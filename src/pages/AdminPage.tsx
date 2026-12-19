import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bot,
  CalendarPlus,
  CheckCircle2,
  CreditCard,
  Database,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  Link2,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { AI_TIER_DEFAULTS } from '../data/catalogDefaults';
import { AdminAnalyticsPanel } from '../components/AdminAnalyticsPanel';
import { AdminWebhooksPanel } from '../components/AdminWebhooksPanel';
import {
  exportSubscriptionsCsv,
  exportSubscriptionsPdf,
} from '../utils/adminReportExports';
import {
  syncWebhookEndpointsToServer,
  triggerOutboundWebhookEvent,
} from '../services/webhookService';
import {
  downloadCrmExportCsv,
  fetchCrmAnalytics,
  fetchCrmStatus,
  syncLeadToCrms,
  type CrmAnalyticsResponse,
  type CrmStatusResponse,
  type CrmSyncResponse,
  type CrmTarget,
} from '../services/crmSyncService';
import { useAuth } from '../context/AuthContext';
import {
  adminUpdateSubscription,
  adminUpsertUserAIQuota,
  adminVerifyOrRejectAirtmPayment,
  deleteAssistant,
  fetchAllAirtmPayments,
  fetchAllAssistantsForAdmin,
  fetchAllCrmSyncLogs,
  fetchAllLeads,
  fetchAllSubscriptions,
  fetchAllUserAIQuotas,
  fetchAllUsers,
  fetchPlans,
  fetchProducts,
  fetchTotalAssistantMessagesCountForAdmin,
  fetchWebhookEndpoints,
  isSuperAdminEmail,
  removeLead,
  removePlan,
  removeProduct,
  saveAssistant,
  savePlan,
  saveProduct,
  seedDefaultAssistantsToFirestore,
  seedDefaultCatalogToFirestore,
  updateLeadStatus,
  type AssistantInput,
  type PlanInput,
  type ProductInput,
} from '../services/firestoreService';
import type {
  AIPlanTier,
  AgencyLead,
  AirtmPaymentRequest,
  AirtmPaymentStatus,
  Assistant,
  CrmSyncLogRecord,
  LeadStatus,
  PlanCategory,
  PricingPlan,
  ProductStatus,
  SaasProduct,
  SubscriptionRecord,
  SubscriptionStatus,
  UserAIQuota,
  UserProfile,
} from '../types/domain';

export type AdminTab =
  | 'analytics'
  | 'products'
  | 'plans'
  | 'subscriptions'
  | 'airtm-payments'
  | 'leads'
  | 'ai-saas'
  | 'webhooks';

const IMAGE_PRESETS = [
  {
    label: 'MediCore HMS Workstation',
    url: '/assets/aistudio/MediCore_HMS_f5270c4a.jpeg',
  },
  {
    label: 'FlowSync CRM Pipeline',
    url: '/src/assets/images/product_flowsync_crm_1796569722661.jpg',
  },
  {
    label: 'LexVault AI Legal Ops',
    url: '/src/assets/images/product_lexvault_ai_1796569723473.jpg',
  },
  {
    label: 'OmniBot Omnichannel Support',
    url: '/src/assets/images/product_omnibot_1796654102908.jpg',
  },
  {
    label: 'NeuralLead B2B Intelligence',
    url: '/src/assets/images/product_neurallead_1796654101215.jpg',
  },
  {
    label: 'AI E-Commerce Content Studio',
    url: '/src/assets/images/product_ecommerce_studio_1796654102856.jpg',
  },
  {
    label: 'Personal AI Assistant Workspace',
    url: '/src/assets/images/product_personal_assistant_1796654103129.jpg',
  },
  {
    label: 'DescriboAI Content & Media',
    url: '/src/assets/images/product_describo_ai_1796654104062.jpg',
  },
  {
    label: 'LeadFlow AI Outbound SaaS',
    url: '/src/assets/images/product_leadflow_ai_1796658185440.jpg',
  },
  {
    label: 'BillFlow AI Fintech Workspace',
    url: '/src/assets/images/product_billflow_ai_1796658612288.jpg',
  },
  {
    label: 'ClipForge AI Creator Studio',
    url: '/src/assets/images/product_clipforge_ai_1796659448436.jpg',
  },
  {
    label: 'VoxFlow AI Voice Agents',
    url: '/src/assets/images/product_voxflow_ai_1796659949706.jpg',
  },
  {
    label: 'EduFlow Multi-Tenant ERP',
    url: '/src/assets/images/product_eduflow_saas_1796662205289.jpg',
  },
  {
    label: 'CoachPulse Coaching ERP',
    url: '/src/assets/images/product_coachpulse_saas_1796662782853.jpg',
  },
  {
    label: 'GrowBiz ERP B2B Operations',
    url: '/src/assets/images/product_growbiz_erp_saas_1796736325182.jpg',
  },
  {
    label: 'GrowBiz Keyword Pro SEO Suite',
    url: '/src/assets/images/product_keyword_pro_1796822274238.jpg',
  },
];

export function AdminPage({ forcedTab }: { forcedTab?: AdminTab }) {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTabParam = searchParams.get('tab');
  const initialTab: AdminTab =
    forcedTab ??
    (initialTabParam === 'analytics' ||
    initialTabParam === 'ai-saas' ||
    initialTabParam === 'plans' ||
    initialTabParam === 'subscriptions' ||
    initialTabParam === 'airtm-payments' ||
    initialTabParam === 'leads' ||
    initialTabParam === 'webhooks'
      ? initialTabParam
      : 'products');
  const [activeTab, setActiveTabState] = useState<AdminTab>(initialTab);

  useEffect(() => {
    if (forcedTab) {
      setActiveTabState(forcedTab);
    }
  }, [forcedTab]);

  const setActiveTab = (tab: AdminTab) => {
    setActiveTabState(tab);
    if (tab === 'webhooks') {
      navigate('/admin/webhooks', { replace: true });
      return;
    }
    if (forcedTab) {
      navigate(tab === 'products' ? '/admin' : `/admin?tab=${tab}`, { replace: true });
      return;
    }
    setSearchParams(tab === 'products' ? {} : { tab }, { replace: true });
  };
  const [activeWebhookCount, setActiveWebhookCount] = useState(0);
  const [products, setProducts] = useState<SaasProduct[]>([]);
  const [plans, setPlans] = useState<PricingPlan[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [airtmPayments, setAirtmPayments] = useState<AirtmPaymentRequest[]>([]);
  const [leads, setLeads] = useState<AgencyLead[]>([]);
  const [usingDefaultProducts, setUsingDefaultProducts] = useState(false);
  const [usingDefaultPlans, setUsingDefaultPlans] = useState(false);

  // AI Assistant SaaS state
  const [assistants, setAssistants] = useState<Assistant[]>([]);
  const [usingDefaultTemplates, setUsingDefaultTemplates] = useState(false);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [quotas, setQuotas] = useState<UserAIQuota[]>([]);
  const [totalStoredMessages, setTotalStoredMessages] = useState(0);
  const [quotaSearch, setQuotaSearch] = useState('');
  const [savingQuotaUid, setSavingQuotaUid] = useState<string | null>(null);
  const [seedingTemplates, setSeedingTemplates] = useState(false);
  const [quotaDrafts, setQuotaDrafts] = useState<
    Record<string, { plan_tier: AIPlanTier; monthly_limit: number }>
  >({});

  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [processingPaymentId, setProcessingPaymentId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Filters
  const [subFilter, setSubFilter] = useState<'ALL' | SubscriptionStatus>('ALL');
  const [subSearch, setSubSearch] = useState('');
  const [airtmFilter, setAirtmFilter] = useState<'ALL' | AirtmPaymentStatus>('ALL');
  const [airtmSearch, setAirtmSearch] = useState('');
  const [leadFilter, setLeadFilter] = useState<'ALL' | LeadStatus>('ALL');
  const [leadSearch, setLeadSearch] = useState('');

  // CRM Sync & Analytics state
  const [crmStatus, setCrmStatus] = useState<CrmStatusResponse | null>(null);
  const [crmAnalytics, setCrmAnalytics] = useState<CrmAnalyticsResponse | null>(null);
  const [crmSyncLogs, setCrmSyncLogs] = useState<CrmSyncLogRecord[]>([]);
  const [adminCrmTargets, setAdminCrmTargets] = useState<CrmTarget[]>(['hubspot', 'salesforce']);
  const [syncingLeadId, setSyncingLeadId] = useState<string | null>(null);
  const [bulkSyncingCrm, setBulkSyncingCrm] = useState(false);
  const [crmSyncByLeadId, setCrmSyncByLeadId] = useState<
    Record<string, CrmSyncResponse['results']>
  >({});

  // Product Form Modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodForm, setProdForm] = useState<ProductInput>({
    name: '',
    slug: '',
    category: 'Healthcare Operations',
    tagline: '',
    description: '',
    demoUrl: 'https://demo.growbizai.io',
    appUrl: 'https://app.growbizai.io',
    imageUrl: IMAGE_PRESETS[0].url,
    startingPrice: 29,
    status: 'LIVE',
    highlights: ['Automated workflow engine'],
  });
  const [prodHighlightsText, setProdHighlightsText] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);

  // Plan Form Modal
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planForm, setPlanForm] = useState<PlanInput>({
    name: '',
    audience: '',
    category: 'SAAS',
    monthlyPrice: 29,
    yearlyPrice: 24,
    trialDays: 14,
    isPopular: false,
    features: ['1 active SaaS workspace'],
    sortOrder: 1,
  });
  const [planFeaturesText, setPlanFeaturesText] = useState('');
  const [savingPlan, setSavingPlan] = useState(false);

  // Public Template Form Modal
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [templateForm, setTemplateForm] = useState<AssistantInput>({
    name: '',
    role_title: '',
    system_prompt: '',
    welcome_message: '',
    is_public_template: true,
  });
  const [savingTemplate, setSavingTemplate] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setActionError(null);
    try {
      const [
        prodRes,
        planRes,
        subItems,
        airtmItems,
        leadItems,
        asstRes,
        userItems,
        quotaItems,
        msgCount,
        crmRes,
        crmAnalyticsRes,
        crmLogItems,
        webhookItems,
      ] = await Promise.all([
        fetchProducts(),
        fetchPlans(),
        fetchAllSubscriptions(),
        fetchAllAirtmPayments(),
        fetchAllLeads(),
        fetchAllAssistantsForAdmin(),
        fetchAllUsers(),
        fetchAllUserAIQuotas(),
        fetchTotalAssistantMessagesCountForAdmin(),
        fetchCrmStatus(),
        fetchCrmAnalytics(),
        fetchAllCrmSyncLogs().catch(() => []),
        fetchWebhookEndpoints().catch(() => []),
      ]);
      setProducts(prodRes.items);
      setUsingDefaultProducts(prodRes.usingDefaults);
      setPlans(planRes.items);
      setUsingDefaultPlans(planRes.usingDefaults);
      setSubscriptions(subItems);
      setAirtmPayments(airtmItems);
      setLeads(leadItems);
      setAssistants(asstRes.items);
      setUsingDefaultTemplates(asstRes.usingDefaults);
      setUsersList(userItems);
      setQuotas(quotaItems);
      setTotalStoredMessages(msgCount);
      setCrmStatus(crmRes);
      setCrmAnalytics(crmAnalyticsRes);
      setCrmSyncLogs(crmLogItems);
      setActiveWebhookCount(webhookItems.filter((ep) => ep.isActive).length);
      void syncWebhookEndpointsToServer(webhookItems).catch(() => undefined);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load admin records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSeedCatalog = async () => {
    setSeeding(true);
    setActionError(null);
    setActionNotice(null);
    try {
      await seedDefaultCatalogToFirestore();
      await loadAll();
      setActionNotice('Default SaaS products and pricing plans published to Firestore.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to publish catalog.');
    } finally {
      setSeeding(false);
    }
  };

  // Product Handlers
  const openNewProduct = () => {
    setEditingProductId(null);
    setProdForm({
      name: '',
      slug: '',
      category: 'AI SaaS Platform',
      tagline: '',
      description: '',
      demoUrl: 'https://demo.growbizai.io',
      appUrl: 'https://app.growbizai.io',
      imageUrl: IMAGE_PRESETS[0].url,
      startingPrice: 49,
      status: 'LIVE',
      highlights: ['Automated workflow engine'],
    });
    setProdHighlightsText('Automated workflow engine\nWhatsApp & CRM sync\n99.9% uptime SLA');
    setProductModalOpen(true);
  };

  const openEditProduct = (p: SaasProduct) => {
    setEditingProductId(p.id);
    setProdForm({
      id: p.id,
      name: p.name,
      slug: p.slug,
      category: p.category,
      tagline: p.tagline,
      description: p.description,
      demoUrl: p.demoUrl,
      appUrl: p.appUrl,
      imageUrl: p.imageUrl,
      startingPrice: p.startingPrice,
      status: p.status,
      highlights: p.highlights,
    });
    setProdHighlightsText(p.highlights.join('\n'));
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    setActionError(null);
    try {
      const highlights = prodHighlightsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      await saveProduct(
        {
          ...prodForm,
          id: editingProductId ?? undefined,
          highlights: highlights.length > 0 ? highlights : ['Production AI workflow'],
        },
        Boolean(editingProductId),
      );
      setProductModalOpen(false);
      await loadAll();
      setActionNotice(`Saved product "${prodForm.name}".`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (id: string, name: string) => {
    setActionError(null);
    try {
      await removeProduct(id);
      await loadAll();
      setActionNotice(`Deleted product "${name}".`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete product.');
    }
  };

  // Plan Handlers
  const openNewPlan = () => {
    setEditingPlanId(null);
    setPlanForm({
      name: '',
      audience: 'For growing operational teams',
      category: 'SAAS',
      monthlyPrice: 49,
      yearlyPrice: 39,
      trialDays: 14,
      isPopular: false,
      features: ['1 active workspace'],
      sortOrder: plans.length + 1,
    });
    setPlanFeaturesText('1 active workspace\n10,000 monthly automation runs\nEmail & WhatsApp alerts');
    setPlanModalOpen(true);
  };

  const openEditPlan = (p: PricingPlan) => {
    setEditingPlanId(p.id);
    setPlanForm({
      id: p.id,
      name: p.name,
      audience: p.audience,
      category: p.category,
      monthlyPrice: p.monthlyPrice,
      yearlyPrice: p.yearlyPrice,
      trialDays: p.trialDays,
      isPopular: p.isPopular,
      features: p.features,
      sortOrder: p.sortOrder,
    });
    setPlanFeaturesText(p.features.join('\n'));
    setPlanModalOpen(true);
  };

  const handleSavePlan = async (e: FormEvent) => {
    e.preventDefault();
    setSavingPlan(true);
    setActionError(null);
    try {
      const features = planFeaturesText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      await savePlan({
        ...planForm,
        id: editingPlanId ?? undefined,
        features: features.length > 0 ? features : ['Standard platform access'],
      });
      setPlanModalOpen(false);
      await loadAll();
      setActionNotice(`Saved pricing plan "${planForm.name}".`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save pricing plan.');
    } finally {
      setSavingPlan(false);
    }
  };

  const handleDeletePlan = async (id: string, name: string) => {
    setActionError(null);
    try {
      await removePlan(id);
      await loadAll();
      setActionNotice(`Deleted plan "${name}".`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete plan.');
    }
  };

  // Subscription Handlers
  const handleActivateSub = async (sub: SubscriptionRecord) => {
    setActionError(null);
    try {
      await adminUpdateSubscription(sub.id, { status: 'ACTIVE' });

      // Automatically sync UserAIQuota when activating Personal AI Assistant tiers
      let quotaSyncNote = '';
      if (
        sub.productId === 'personal-ai-assistant' ||
        sub.planId === 'ai-assistant-pro' ||
        sub.planId === 'ai-assistant-agencyclient'
      ) {
        const targetTier: AIPlanTier =
          sub.planId === 'ai-assistant-agencyclient' ||
          sub.planName.toLowerCase().includes('agency')
            ? 'AgencyClient'
            : 'Pro';
        await adminUpsertUserAIQuota({
          user_id: sub.userId,
          user_email: sub.userEmail,
          user_name: sub.userName,
          plan_tier: targetTier,
          monthly_limit: AI_TIER_DEFAULTS[targetTier],
          messages_used: 0,
          is_enabled: true,
        });
        quotaSyncNote = ` & upgraded UserAIQuota to ${targetTier} (${AI_TIER_DEFAULTS[targetTier].toLocaleString()}/mo)`;
      }

      await loadAll();
      const baseWebhookPayload = {
        subscriptionId: sub.id,
        previousStatus: sub.status,
        newStatus: 'ACTIVE',
        productId: sub.productId,
        productName: sub.productName,
        planId: sub.planId,
        planName: sub.planName,
        billingCycle: sub.billingCycle,
        amountUsd: sub.amountUsd,
        userEmail: sub.userEmail,
        userName: sub.userName,
        ...(sub.companyName ? { companyName: sub.companyName } : {}),
        ...(sub.websiteUrl ? { websiteUrl: sub.websiteUrl } : {}),
        validUntil: sub.validUntil.toISOString(),
      };
      void triggerOutboundWebhookEvent('subscription.activated', baseWebhookPayload);
      void triggerOutboundWebhookEvent('subscription.status_changed', baseWebhookPayload);
      setActionNotice(
        `Activated ${sub.productName} subscription for ${sub.userEmail}${quotaSyncNote}.`,
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to activate subscription.');
    }
  };

  const handleExtendSub = async (sub: SubscriptionRecord, addDays: number) => {
    setActionError(null);
    try {
      const baseMs = Math.max(Date.now(), sub.validUntil.getTime());
      const nextDate = new Date(baseMs + addDays * 24 * 60 * 60 * 1000);
      const nextStatus = sub.status === 'PENDING' ? 'ACTIVE' : sub.status;
      await adminUpdateSubscription(sub.id, {
        status: nextStatus,
        validUntil: nextDate,
      });
      await loadAll();
      void triggerOutboundWebhookEvent('subscription.status_changed', {
        subscriptionId: sub.id,
        previousStatus: sub.status,
        newStatus: nextStatus,
        productId: sub.productId,
        productName: sub.productName,
        planId: sub.planId,
        planName: sub.planName,
        billingCycle: sub.billingCycle,
        amountUsd: sub.amountUsd,
        userEmail: sub.userEmail,
        userName: sub.userName,
        ...(sub.companyName ? { companyName: sub.companyName } : {}),
        ...(sub.websiteUrl ? { websiteUrl: sub.websiteUrl } : {}),
        validUntil: nextDate.toISOString(),
        extendedDays: addDays,
      });
      setActionNotice(
        `Extended ${sub.productName} for ${sub.userEmail} by ${addDays} days to ${nextDate.toLocaleDateString()}.`,
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to extend validity date.');
    }
  };

  const handleCancelSub = async (sub: SubscriptionRecord) => {
    setActionError(null);
    try {
      await adminUpdateSubscription(sub.id, { status: 'CANCELLED' });
      await loadAll();
      const cancelPayload = {
        subscriptionId: sub.id,
        previousStatus: sub.status,
        newStatus: 'CANCELLED',
        productId: sub.productId,
        productName: sub.productName,
        planId: sub.planId,
        planName: sub.planName,
        billingCycle: sub.billingCycle,
        amountUsd: sub.amountUsd,
        userEmail: sub.userEmail,
        userName: sub.userName,
        ...(sub.companyName ? { companyName: sub.companyName } : {}),
        ...(sub.websiteUrl ? { websiteUrl: sub.websiteUrl } : {}),
        validUntil: sub.validUntil.toISOString(),
      };
      void triggerOutboundWebhookEvent('subscription.cancelled', cancelPayload);
      void triggerOutboundWebhookEvent('subscription.status_changed', cancelPayload);
      setActionNotice(`Cancelled subscription for ${sub.userEmail}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to cancel subscription.');
    }
  };

  // Lead Handlers
  const handleLeadStatus = async (leadId: string, status: LeadStatus) => {
    setActionError(null);
    try {
      await updateLeadStatus(leadId, status);
      await loadAll();
      setActionNotice(`Lead updated to ${status}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update lead status.');
    }
  };

  const handleDeleteLead = async (leadId: string) => {
    setActionError(null);
    try {
      await removeLead(leadId);
      await loadAll();
      setActionNotice('Lead deleted.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete lead.');
    }
  };

  const toggleAdminCrmTarget = (target: CrmTarget) => {
    setAdminCrmTargets((prev) => {
      if (prev.includes(target)) {
        return prev.length === 1 ? prev : prev.filter((item) => item !== target);
      }
      return [...prev, target];
    });
  };

  const handleSyncLeadToCrm = async (lead: AgencyLead) => {
    setSyncingLeadId(lead.id);
    setActionError(null);
    setActionNotice(null);
    try {
      const response = await syncLeadToCrms({
        source: 'admin_sync',
        targets: adminCrmTargets,
        contact: {
          email: lead.email,
          name: lead.name,
          company: lead.company,
          serviceInterest: lead.serviceInterest,
          budgetRange: lead.budgetRange,
          message: lead.message,
        },
      });
      setCrmSyncByLeadId((prev) => ({
        ...prev,
        [lead.id]: response.results,
      }));
      const summary = adminCrmTargets
        .map((target) => {
          const outcome = response.results[target];
          const label = target === 'hubspot' ? 'HubSpot' : 'Salesforce';
          if (!outcome) return `${label}: skipped`;
          if (outcome.status === 'synced') return `${label}: synced`;
          if (outcome.status === 'not_configured') return `${label}: server secret not configured`;
          return `${label}: error (${outcome.message})`;
        })
        .join(' | ');
      setActionNotice(`CRM sync completed for ${lead.email} — ${summary}`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to sync lead to CRM.');
    } finally {
      setSyncingLeadId(null);
    }
  };

  const handleBulkSyncFilteredLeads = async () => {
    if (filteredLeads.length === 0) return;
    setBulkSyncingCrm(true);
    setActionError(null);
    setActionNotice(null);
    const batch = filteredLeads.slice(0, 20);
    let syncedCount = 0;
    let failedCount = 0;
    try {
      for (const lead of batch) {
        try {
          const response = await syncLeadToCrms({
            source: 'admin_sync',
            targets: adminCrmTargets,
            contact: {
              email: lead.email,
              name: lead.name,
              company: lead.company,
              serviceInterest: lead.serviceInterest,
              budgetRange: lead.budgetRange,
              message: lead.message,
            },
          });
          setCrmSyncByLeadId((prev) => ({
            ...prev,
            [lead.id]: response.results,
          }));
          const hasLiveSync = Object.values(response.results).some(
            (outcome) => outcome?.status === 'synced',
          );
          if (hasLiveSync) syncedCount += 1;
        } catch {
          failedCount += 1;
        }
      }
      const suffix =
        filteredLeads.length > batch.length
          ? ` (processed first ${batch.length} of ${filteredLeads.length} filtered leads)`
          : '';
      setActionNotice(
        `Processed ${batch.length} lead(s) across ${adminCrmTargets.join(' & ')}: ${syncedCount} live CRM sync(s)${
          failedCount > 0 ? `, ${failedCount} failed` : ''
        }${suffix}.`,
      );
    } finally {
      setBulkSyncingCrm(false);
    }
  };

  const handleExportLeadsCsv = () => {
    if (filteredLeads.length === 0) return;
    downloadCrmExportCsv(
      `growbizai-crm-leads-${new Date().toISOString().slice(0, 10)}.csv`,
      filteredLeads.map((lead) => {
        const parts = lead.name.trim().split(/\s+/);
        const firstName = parts[0] || '';
        const lastName = parts.slice(1).join(' ');
        return {
          firstName,
          lastName,
          email: lead.email,
          company: lead.company || '',
          leadSource: 'GrowBizAI Agency Console',
          status: lead.status,
          serviceInterest: lead.serviceInterest,
          budgetRange: lead.budgetRange,
          roiAndNotes: lead.message,
          createdAt: lead.createdAt.toISOString(),
        };
      }),
    );
    setActionNotice(`Exported ${filteredLeads.length} CRM-ready lead(s) to CSV.`);
  };

  // AirTM Payment Handlers
  const handleVerifyAirtmPayment = async (payment: AirtmPaymentRequest) => {
    setProcessingPaymentId(payment.id);
    setActionError(null);
    try {
      await adminVerifyOrRejectAirtmPayment(payment.id, 'VERIFIED', {
        subscriptionId: payment.subscriptionId,
        billingCycle: payment.billingCycle,
        adminNotes: 'Verified manually in Super Admin Control Plane',
      });

      if (
        payment.userId !== 'guest' &&
        (payment.productId === 'personal-ai-assistant' ||
          payment.planId === 'ai-assistant-pro' ||
          payment.planId === 'ai-assistant-agencyclient')
      ) {
        const targetTier: AIPlanTier =
          payment.planId === 'ai-assistant-agencyclient' ||
          payment.planName.toLowerCase().includes('agency')
            ? 'AgencyClient'
            : 'Pro';
        await adminUpsertUserAIQuota({
          user_id: payment.userId,
          user_email: payment.userEmail,
          user_name: payment.userName,
          plan_tier: targetTier,
          monthly_limit: AI_TIER_DEFAULTS[targetTier],
          messages_used: 0,
          is_enabled: true,
        });
      }

      await loadAll();
      const gwLabel =
        payment.paymentMethod === 'BKASH'
          ? 'bKash'
          : payment.paymentMethod === 'NAGAD'
            ? 'Nagad'
            : 'AirTM';
      const senderInfo = payment.senderAccount || payment.clientAirtmEmail || payment.userEmail;
      void triggerOutboundWebhookEvent('saas.purchase.verified', {
        paymentId: payment.id,
        subscriptionId: payment.subscriptionId,
        productId: payment.productId,
        productName: payment.productName,
        planId: payment.planId,
        planName: payment.planName,
        billingCycle: payment.billingCycle,
        amountUsd: payment.amountUsd,
        paymentMethod: payment.paymentMethod ?? 'AIRTM',
        transactionId: payment.transactionId,
        userEmail: payment.userEmail,
        userName: payment.userName,
        ...(payment.companyName ? { companyName: payment.companyName } : {}),
        ...(payment.websiteUrl ? { websiteUrl: payment.websiteUrl } : {}),
        status: 'VERIFIED',
      });
      if (payment.subscriptionId) {
        const subPayload = {
          subscriptionId: payment.subscriptionId,
          previousStatus: 'PENDING',
          newStatus: 'ACTIVE',
          productId: payment.productId,
          productName: payment.productName,
          planId: payment.planId,
          planName: payment.planName,
          billingCycle: payment.billingCycle,
          amountUsd: payment.amountUsd,
          userEmail: payment.userEmail,
          userName: payment.userName,
          ...(payment.companyName ? { companyName: payment.companyName } : {}),
          ...(payment.websiteUrl ? { websiteUrl: payment.websiteUrl } : {}),
          paymentMethod: payment.paymentMethod ?? 'AIRTM',
          transactionId: payment.transactionId,
        };
        void triggerOutboundWebhookEvent('subscription.activated', subPayload);
        void triggerOutboundWebhookEvent('subscription.status_changed', subPayload);
      }
      setActionNotice(
        `Verified ${gwLabel} transaction ${payment.transactionId} (${senderInfo})${
          payment.subscriptionId ? ' and activated subscription' : ''
        }.`,
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to verify payment.');
    } finally {
      setProcessingPaymentId(null);
    }
  };

  const handleRejectAirtmPayment = async (payment: AirtmPaymentRequest) => {
    setProcessingPaymentId(payment.id);
    setActionError(null);
    try {
      await adminVerifyOrRejectAirtmPayment(payment.id, 'REJECTED', {
        adminNotes: 'Transaction ID could not be matched in payment ledger.',
      });
      await loadAll();
      setActionNotice(`Marked payment ${payment.transactionId} as REJECTED.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to reject payment.');
    } finally {
      setProcessingPaymentId(null);
    }
  };

  const filteredSubs = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    return subscriptions.filter((s) => {
      if (subFilter !== 'ALL' && s.status !== subFilter) return false;
      if (!q) return true;
      return (
        s.userName.toLowerCase().includes(q) ||
        s.userEmail.toLowerCase().includes(q) ||
        s.productName.toLowerCase().includes(q) ||
        (s.companyName ?? '').toLowerCase().includes(q) ||
        (s.websiteUrl ?? '').toLowerCase().includes(q) ||
        (s.airtmTransactionId ?? '').toLowerCase().includes(q) ||
        (s.senderAccount ?? '').toLowerCase().includes(q) ||
        (s.clientAirtmEmail ?? '').toLowerCase().includes(q)
      );
    });
  }, [subscriptions, subFilter, subSearch]);

  const filteredAirtmPayments = useMemo(() => {
    const q = airtmSearch.trim().toLowerCase();
    return airtmPayments.filter((p) => {
      if (airtmFilter !== 'ALL' && p.status !== airtmFilter) return false;
      if (!q) return true;
      return (
        (p.senderAccount ?? '').toLowerCase().includes(q) ||
        (p.clientAirtmEmail ?? '').toLowerCase().includes(q) ||
        (p.paymentMethod ?? '').toLowerCase().includes(q) ||
        (p.companyName ?? '').toLowerCase().includes(q) ||
        (p.websiteUrl ?? '').toLowerCase().includes(q) ||
        p.transactionId.toLowerCase().includes(q) ||
        p.productName.toLowerCase().includes(q) ||
        p.planName.toLowerCase().includes(q) ||
        p.userName.toLowerCase().includes(q) ||
        p.userEmail.toLowerCase().includes(q)
      );
    });
  }, [airtmPayments, airtmFilter, airtmSearch]);

  const filteredLeads = useMemo(() => {
    const q = leadSearch.trim().toLowerCase();
    return leads.filter((l) => {
      if (leadFilter !== 'ALL' && l.status !== leadFilter) return false;
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        l.serviceInterest.toLowerCase().includes(q) ||
        (l.company ?? '').toLowerCase().includes(q)
      );
    });
  }, [leads, leadFilter, leadSearch]);

  const activeSubCount = subscriptions.filter(
    (s) => s.status === 'ACTIVE' || s.status === 'TRIAL' || s.status === 'TRIAL_ACTIVE',
  ).length;
  const pendingAirtmCount = airtmPayments.filter(
    (p) => p.status === 'PENDING_VERIFICATION',
  ).length;
  const newLeadCount = leads.filter((l) => l.status === 'NEW').length;

  // AI Assistant SaaS Handlers & Derived Data
  const publicTemplates = useMemo(
    () => assistants.filter((a) => a.is_public_template),
    [assistants],
  );

  const mergedUserQuotas = useMemo(() => {
    const quotaByUid = new Map<string, UserAIQuota>();
    for (const q of quotas) {
      quotaByUid.set(q.user_id, q);
    }

    const rows: UserAIQuota[] = [];
    const seen = new Set<string>();

    for (const u of usersList) {
      seen.add(u.uid);
      const existingQuota = quotaByUid.get(u.uid);
      rows.push(
        existingQuota ?? {
          id: u.uid,
          user_id: u.uid,
          user_email: u.email,
          user_name: u.displayName,
          plan_tier: 'Free',
          monthly_limit: AI_TIER_DEFAULTS.Free,
          messages_used: 0,
          is_enabled: true,
          updated_at: u.updatedAt,
        },
      );
    }

    for (const q of quotas) {
      if (!seen.has(q.user_id)) {
        rows.push(q);
      }
    }

    const search = quotaSearch.trim().toLowerCase();
    if (!search) return rows;
    return rows.filter(
      (r) =>
        r.user_name.toLowerCase().includes(search) ||
        r.user_email.toLowerCase().includes(search) ||
        r.plan_tier.toLowerCase().includes(search),
    );
  }, [usersList, quotas, quotaSearch]);

  const adminUserIds = useMemo(() => {
    const ids = new Set<string>();
    for (const u of usersList) {
      if (u.role === 'ADMIN' || isSuperAdminEmail(u.email)) {
        ids.add(u.uid);
      }
    }
    return ids;
  }, [usersList]);

  const aiMetrics = useMemo(() => {
    const activeUsers = mergedUserQuotas.filter((q) => q.is_enabled).length;
    const totalQuotaUsed = mergedUserQuotas.reduce((acc, q) => acc + q.messages_used, 0);
    const totalQuotaLimit = mergedUserQuotas.reduce((acc, q) => acc + q.monthly_limit, 0);
    const totalMessages = Math.max(totalStoredMessages, totalQuotaUsed);
    const utilizationPct =
      totalQuotaLimit > 0 ? Math.min(100, Math.round((totalQuotaUsed / totalQuotaLimit) * 100)) : 0;
    return {
      activeUsers,
      totalMessages,
      totalQuotaUsed,
      totalQuotaLimit,
      utilizationPct,
    };
  }, [mergedUserQuotas, totalStoredMessages]);

  const handleSeedDefaultTemplates = async () => {
    if (!profile) return;
    setSeedingTemplates(true);
    setActionError(null);
    try {
      await seedDefaultAssistantsToFirestore(profile.uid);
      await loadAll();
      setActionNotice('Default public AI Assistant templates published to Firestore.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to publish default templates.');
    } finally {
      setSeedingTemplates(false);
    }
  };

  const openNewTemplate = () => {
    setEditingTemplateId(null);
    setTemplateForm({
      name: '',
      role_title: 'AI Operations Specialist',
      system_prompt:
        'You are a knowledgeable GrowBizAI assistant. Deliver clear, structured, actionable answers.',
      welcome_message: 'Hello! Share your goal or paste context below to get started.',
      is_public_template: true,
    });
    setTemplateModalOpen(true);
  };

  const openEditTemplate = (tpl: Assistant) => {
    setEditingTemplateId(tpl.id);
    setTemplateForm({
      id: tpl.id,
      name: tpl.name,
      role_title: tpl.role_title,
      system_prompt: tpl.system_prompt,
      welcome_message: tpl.welcome_message,
      is_public_template: true,
    });
    setTemplateModalOpen(true);
  };

  const handleSaveTemplate = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSavingTemplate(true);
    setActionError(null);
    try {
      await saveAssistant(
        {
          ...templateForm,
          id: editingTemplateId ?? undefined,
          is_public_template: true,
        },
        profile.uid,
        Boolean(editingTemplateId),
        true,
      );
      setTemplateModalOpen(false);
      await loadAll();
      setActionNotice(`Saved public AI template "${templateForm.name}".`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save AI template.');
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleDeleteTemplate = async (tpl: Assistant) => {
    setActionError(null);
    try {
      await deleteAssistant(tpl.id);
      await loadAll();
      setActionNotice(`Deleted AI template "${tpl.name}".`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete AI template.');
    }
  };

  const getDraftForRow = (row: UserAIQuota) =>
    quotaDrafts[row.user_id] ?? {
      plan_tier: row.plan_tier,
      monthly_limit: row.monthly_limit,
    };

  const handleQuotaDraftTierChange = (row: UserAIQuota, nextTier: AIPlanTier) => {
    setQuotaDrafts((prev) => ({
      ...prev,
      [row.user_id]: {
        plan_tier: nextTier,
        monthly_limit: AI_TIER_DEFAULTS[nextTier],
      },
    }));
  };

  const handleQuotaDraftLimitChange = (row: UserAIQuota, nextLimit: number) => {
    const current = getDraftForRow(row);
    setQuotaDrafts((prev) => ({
      ...prev,
      [row.user_id]: {
        ...current,
        monthly_limit: Math.max(0, nextLimit),
      },
    }));
  };

  const handleSaveUserQuota = async (
    row: UserAIQuota,
    overrides?: Partial<{
      plan_tier: AIPlanTier;
      monthly_limit: number;
      messages_used: number;
      is_enabled: boolean;
    }>,
  ) => {
    setSavingQuotaUid(row.user_id);
    setActionError(null);
    try {
      const draft = getDraftForRow(row);
      await adminUpsertUserAIQuota({
        user_id: row.user_id,
        user_email: row.user_email,
        user_name: row.user_name,
        plan_tier: overrides?.plan_tier ?? draft.plan_tier,
        monthly_limit: overrides?.monthly_limit ?? draft.monthly_limit,
        messages_used: overrides?.messages_used ?? row.messages_used,
        is_enabled: overrides?.is_enabled ?? row.is_enabled,
      });
      await loadAll();
      setActionNotice(`Updated AI Assistant quota & access for ${row.user_email}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update user AI quota.');
    } finally {
      setSavingQuotaUid(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800/70">
        <div>
          <p className="text-xs font-medium text-cyan-300 mb-1">
            Studio Operations / Super Admin
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            GrowBizAI <span className="text-metallic">Control Plane</span>
          </h1>
          {profile?.email && (
            <p className="text-xs text-[#94A3B8] mt-1">
              Signed in as <span className="text-[#FBBF24] font-medium">{profile.email}</span> · Super Admin
            </p>
          )}
        </div>

        {(usingDefaultProducts || usingDefaultPlans) && (
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleSeedCatalog()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold btn-primary-glow disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0"
          >
            <Database className="w-4 h-4" />
            {seeding ? 'Publishing Catalog...' : 'Publish Default Catalog to Firestore'}
          </button>
        )}
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card glass-card-hover rounded-xl p-5">
          <p className="text-xs text-[#94A3B8]">SaaS Products</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-white mt-1.5">
            {products.length}
          </p>
        </div>
        <div className="glass-card glass-card-hover rounded-xl p-5">
          <p className="text-xs text-[#94A3B8]">Pricing Tiers</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-white mt-1.5">
            {plans.length}
          </p>
        </div>
        <div className="glass-card glass-card-hover rounded-xl p-5">
          <p className="text-xs text-[#94A3B8]">Active &amp; Trial Clients</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-white mt-1.5">
            {activeSubCount}
          </p>
        </div>
        <div className="glass-card glass-card-hover rounded-xl p-5">
          <p className="text-xs text-[#94A3B8]">New Consultation Leads</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-white mt-1.5">
            {newLeadCount}
          </p>
        </div>
      </div>

      {actionError && (
        <div className="p-4 rounded-lg bg-rose-950/30 border border-rose-900/60 text-xs text-rose-300">
          {actionError}
        </div>
      )}
      {actionNotice && (
        <div className="p-4 rounded-lg bg-[#10B981]/10 border border-[#10B981]/30 text-xs text-[#10B981] flex items-center justify-between gap-4">
          <span>{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-emerald-200 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 glass-card rounded-lg w-fit">
        {(
          [
            { id: 'analytics', label: 'Revenue & CRM Analytics' },
            { id: 'products', label: 'SaaS Products' },
            { id: 'plans', label: 'Pricing & Plans' },
            { id: 'subscriptions', label: 'Subscriptions & Clients' },
            {
              id: 'airtm-payments',
              label:
                pendingAirtmCount > 0
                  ? `AirTM Payments (${pendingAirtmCount})`
                  : 'AirTM Payments',
            },
            { id: 'leads', label: 'Agency Leads' },
            { id: 'ai-saas', label: 'AI Assistant SaaS' },
            {
              id: 'webhooks',
              label: activeWebhookCount > 0 ? `Webhooks (${activeWebhookCount})` : 'Webhooks',
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-all whitespace-nowrap ${
              activeTab === tab.id
                ? 'btn-primary-glow'
                : tab.id === 'airtm-payments' && pendingAirtmCount > 0
                  ? 'text-[#FCD34D] hover:text-white'
                  : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 0: Revenue & CRM Sync Analytics */}
      {activeTab === 'analytics' && (
        <AdminAnalyticsPanel
          subscriptions={subscriptions}
          airtmPayments={airtmPayments}
          leads={leads}
          crmSyncLogs={crmSyncLogs}
          crmAnalytics={crmAnalytics}
          crmStatus={crmStatus}
          onRefresh={() => void loadAll()}
          refreshing={loading}
          onNavigateTab={(tab) => setActiveTab(tab)}
        />
      )}

      {/* Tab: Outbound Webhooks Management */}
      {activeTab === 'webhooks' && (
        <AdminWebhooksPanel onCountChange={setActiveWebhookCount} />
      )}

      {/* Tab 1: SaaS Products Manager */}
      {activeTab === 'products' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-[#94A3B8]">
              Manage public SaaS products displayed on the Home showcase and subscription modal.
            </p>
            <button
              type="button"
              onClick={openNewProduct}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold btn-primary-glow rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add SaaS Product
            </button>
          </div>

          <div className="glass-card rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 text-xs text-[#94A3B8]">
                    <th className="py-3 px-4 font-medium">Product</th>
                    <th className="py-3 px-4 font-medium">Category</th>
                    <th className="py-3 px-4 font-medium text-right">Starting Price</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">URLs</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-8 px-4 text-center text-[#94A3B8]">
                        Loading products...
                      </td>
                    </tr>
                  ) : (
                    products.map((prod) => (
                      <tr key={prod.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-white">{prod.name}</p>
                          <p className="text-xs text-[#94A3B8] font-mono">{prod.slug}</p>
                        </td>
                        <td className="py-3.5 px-4 text-slate-300 text-xs">{prod.category}</td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-white">
                          ${prod.startingPrice}/mo
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          <span
                            className={
                              prod.status === 'LIVE'
                                ? 'inline-flex items-center gap-1.5 text-[#10B981] font-medium'
                                : 'inline-flex items-center gap-1.5 text-[#F59E0B] font-medium'
                            }
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                prod.status === 'LIVE' ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                              }`}
                            />
                            {prod.status === 'LIVE' ? 'Live' : 'Coming Soon'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#94A3B8] max-w-[220px] truncate">
                          {prod.appUrl}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditProduct(prod)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs btn-secondary-glass rounded-md"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteProduct(prod.id, prod.name)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-rose-300 border border-slate-800 hover:border-rose-800 rounded-md transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Tab 2: Pricing & Plans Manager */}
      {activeTab === 'plans' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-[#94A3B8]">
              Configure SaaS subscription tiers and Custom Agency Retainer plans in USD.
            </p>
            <button
              type="button"
              onClick={openNewPlan}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold btn-primary-glow rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add Pricing Plan
            </button>
          </div>

          <div className="glass-card rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 text-xs text-[#94A3B8]">
                    <th className="py-3 px-4 font-medium">Plan</th>
                    <th className="py-3 px-4 font-medium">Category</th>
                    <th className="py-3 px-4 font-medium text-right">Monthly</th>
                    <th className="py-3 px-4 font-medium text-right">Yearly / mo</th>
                    <th className="py-3 px-4 font-medium text-right">Trial Days</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {plans.map((plan) => (
                    <tr key={plan.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-white">
                          {plan.name}{' '}
                          {plan.isPopular && (
                            <span className="text-xs text-[#F59E0B] font-medium ml-1.5">
                              · Most Popular
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[#94A3B8]">{plan.audience}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-300">
                        {plan.category === 'AGENCY' ? 'Agency Retainer' : 'SaaS Tier'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-white">
                        ${plan.monthlyPrice}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-300">
                        ${plan.yearlyPrice}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-300">
                        {plan.trialDays}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditPlan(plan)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs btn-secondary-glass rounded-md"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeletePlan(plan.id, plan.name)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-rose-300 border border-slate-800 hover:border-rose-800 rounded-md transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Tab 3: Subscriptions & Clients */}
      {activeTab === 'subscriptions' && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={subSearch}
                onChange={(e) => setSubSearch(e.target.value)}
                placeholder="Search client email, name, or product..."
                className="w-full pl-9 pr-3.5 py-2 text-xs input-obsidian rounded-lg"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-1 p-1 glass-card rounded-lg">
                {(
                  ['ALL', 'PENDING', 'TRIAL', 'TRIAL_ACTIVE', 'ACTIVE', 'EXPIRED', 'CANCELLED'] as const
                ).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setSubFilter(status)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      subFilter === status
                        ? 'bg-white/10 text-white border border-cyan-400/30'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {status === 'ALL' ? 'All' : status}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  const filename = exportSubscriptionsCsv(filteredSubs, subFilter);
                  setActionNotice(
                    `Exported ${filteredSubs.length} subscription(s) to ${filename}.`,
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium btn-secondary-glass rounded-lg whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#10B981]" />
                Export CSV
              </button>

              <button
                type="button"
                onClick={() => {
                  const filename = exportSubscriptionsPdf(filteredSubs, subFilter);
                  setActionNotice(
                    `Exported ${filteredSubs.length} subscription(s) to ${filename}.`,
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold btn-gold-glow rounded-lg whitespace-nowrap"
              >
                <FileDown className="w-3.5 h-3.5" />
                Export PDF
              </button>
            </div>
          </div>

          <div className="glass-card rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 text-xs text-[#94A3B8]">
                    <th className="py-3 px-4 font-medium">Client</th>
                    <th className="py-3 px-4 font-medium">Product &amp; Plan</th>
                    <th className="py-3 px-4 font-medium text-right">Amount</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">Valid Until</th>
                    <th className="py-3 px-4 font-medium text-right">Admin Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {filteredSubs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 px-4 text-center text-[#94A3B8]">
                        No subscriptions match the current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredSubs.map((sub) => (
                      <tr key={sub.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-white">{sub.userName}</p>
                          <p className="text-xs text-[#94A3B8]">
                            {sub.userEmail}
                            {sub.companyName ? ` · ${sub.companyName}` : ''}
                          </p>
                          {sub.websiteUrl && /^https?:\/\//i.test(sub.websiteUrl) && (
                            <a
                              href={sub.websiteUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1 inline-flex items-center gap-1 text-[11px] font-mono text-[#10B981] hover:text-[#FBBF24] hover:underline break-all"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>{sub.websiteUrl}</span>
                            </a>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-300">
                          <p className="font-medium text-white">{sub.productName}</p>
                          <p className="text-[#94A3B8]">
                            {sub.planName} ({sub.billingCycle})
                          </p>
                          {(sub.paymentMethod === 'AIRTM' ||
                            sub.paymentMethod === 'BKASH' ||
                            sub.paymentMethod === 'NAGAD') &&
                            sub.airtmTransactionId && (
                              <p className="mt-1 font-mono text-[11px] text-[#FCD34D]">
                                {sub.paymentMethod === 'BKASH'
                                  ? 'bKash'
                                  : sub.paymentMethod === 'NAGAD'
                                    ? 'Nagad'
                                    : 'AirTM'}{' '}
                                Tx: {sub.airtmTransactionId}
                                {sub.senderAccount || sub.clientAirtmEmail
                                  ? ` · ${sub.senderAccount || sub.clientAirtmEmail}`
                                  : ''}
                              </p>
                            )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-white">
                          {sub.billingCycle === 'LIFETIME'
                            ? `$${sub.amountUsd} once`
                            : `$${sub.amountUsd}/mo`}
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          <span
                            className={
                              sub.status === 'ACTIVE'
                                ? 'text-[#10B981] font-medium'
                                : sub.status === 'TRIAL_ACTIVE' || sub.status === 'TRIAL'
                                  ? 'text-cyan-300 font-medium'
                                  : sub.status === 'PENDING'
                                    ? 'text-[#F59E0B] font-medium'
                                    : sub.status === 'EXPIRED'
                                      ? 'text-rose-400 font-medium'
                                      : 'text-[#94A3B8]'
                            }
                          >
                            {sub.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-300">
                          {sub.billingCycle === 'LIFETIME'
                            ? 'Lifetime'
                            : sub.validUntil.toLocaleDateString('en-US', {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                              })}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            {sub.status !== 'ACTIVE' && (
                              <button
                                type="button"
                                onClick={() => void handleActivateSub(sub)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#10B981] border border-[#10B981]/40 hover:bg-[#10B981]/10 rounded-md transition-colors whitespace-nowrap"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Activate
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleExtendSub(sub, 30)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-cyan-300 border border-slate-700/80 hover:border-cyan-400/60 rounded-md transition-colors whitespace-nowrap"
                            >
                              <CalendarPlus className="w-3.5 h-3.5" />
                              +30d
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleExtendSub(sub, 365)}
                              className="px-2.5 py-1.5 text-xs btn-secondary-glass rounded-md whitespace-nowrap"
                            >
                              +1yr
                            </button>
                            {sub.status !== 'CANCELLED' && (
                              <button
                                type="button"
                                onClick={() => void handleCancelSub(sub)}
                                className="px-2.5 py-1.5 text-xs text-rose-300 border border-slate-800 hover:border-rose-800 rounded-md transition-colors whitespace-nowrap"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Tab 3B: AirTM Payments Verification Queue */}
      {activeTab === 'airtm-payments' && (
        <section className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-xs text-[#94A3B8]">
              <CreditCard className="w-4 h-4 text-[#FBBF24] shrink-0" />
              <span>
                Verify transfers received at{' '}
                <strong className="font-mono text-white">mdniloyparves76@gmail.com</strong> (AirTM)
                or <strong className="font-mono text-white">+8801571236697</strong> (bKash /
                Nagad) and activate their subscription.
              </span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={airtmSearch}
                  onChange={(e) => setAirtmSearch(e.target.value)}
                  placeholder="Search gateway, sender, or Tx ID..."
                  className="w-full pl-9 pr-3.5 py-2 text-xs input-obsidian rounded-lg"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 glass-card rounded-lg">
                {(['ALL', 'PENDING_VERIFICATION', 'VERIFIED', 'REJECTED'] as const).map(
                  (status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setAirtmFilter(status)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        airtmFilter === status
                          ? 'bg-white/10 text-white border border-cyan-400/30'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {status === 'ALL'
                        ? 'All'
                        : status === 'PENDING_VERIFICATION'
                          ? 'Pending'
                          : status === 'VERIFIED'
                            ? 'Verified'
                            : 'Rejected'}
                    </button>
                  ),
                )}
              </div>
            </div>
          </div>

          <div className="glass-card rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 text-xs text-[#94A3B8]">
                    <th className="py-3 px-4 font-medium">Client</th>
                    <th className="py-3 px-4 font-medium">Gateway, Sender &amp; Tx ID</th>
                    <th className="py-3 px-4 font-medium">Product &amp; Plan</th>
                    <th className="py-3 px-4 font-medium text-right">Amount USD</th>
                    <th className="py-3 px-4 font-medium">Submitted</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Verification Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {filteredAirtmPayments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 px-4 text-center text-[#94A3B8]">
                        No payment verification requests found.
                      </td>
                    </tr>
                  ) : (
                    filteredAirtmPayments.map((payment) => {
                      const isProcessing = processingPaymentId === payment.id;
                      const gwLabel =
                        payment.paymentMethod === 'BKASH'
                          ? 'bKash'
                          : payment.paymentMethod === 'NAGAD'
                            ? 'Nagad'
                            : 'AirTM';
                      const senderDisplay =
                        payment.senderAccount || payment.clientAirtmEmail || payment.userEmail;
                      return (
                        <tr key={payment.id} className="hover:bg-white/[0.02] transition-colors">
                          <td className="py-3.5 px-4">
                            <p className="font-medium text-white">{payment.userName}</p>
                            <p className="text-xs text-[#94A3B8]">
                              {payment.userEmail}
                              {payment.companyName ? ` · ${payment.companyName}` : ''}
                            </p>
                            {payment.websiteUrl && /^https?:\/\//i.test(payment.websiteUrl) && (
                              <a
                                href={payment.websiteUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-flex items-center gap-1 text-[11px] font-mono text-[#10B981] hover:text-[#FBBF24] hover:underline break-all"
                              >
                                <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>{payment.websiteUrl}</span>
                              </a>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs">
                            <p className="font-mono text-[#FCD34D] font-semibold">
                              {gwLabel} · {payment.transactionId}
                            </p>
                            <p className="text-[#94A3B8] mt-0.5">
                              From: <span className="text-slate-200">{senderDisplay}</span>
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-xs">
                            <p className="font-medium text-white">{payment.productName}</p>
                            <p className="text-[#94A3B8]">
                              {payment.planName} ({payment.billingCycle})
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-white">
                            ${payment.amountUsd.toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-[#94A3B8] whitespace-nowrap">
                            {payment.createdAt.toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="py-3.5 px-4 text-xs">
                            <span
                              className={
                                payment.status === 'VERIFIED'
                                  ? 'text-[#10B981] font-semibold'
                                  : payment.status === 'REJECTED'
                                    ? 'text-rose-400 font-semibold'
                                    : 'text-[#F59E0B] font-semibold'
                              }
                            >
                              {payment.status === 'PENDING_VERIFICATION'
                                ? 'PENDING'
                                : payment.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              {payment.status !== 'VERIFIED' && (
                                <button
                                  type="button"
                                  disabled={isProcessing}
                                  onClick={() => void handleVerifyAirtmPayment(payment)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#10B981] border border-[#10B981]/40 hover:bg-[#10B981]/10 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  {payment.subscriptionId ? 'Verify & Activate' : 'Verify Payment'}
                                </button>
                              )}
                              {payment.status !== 'REJECTED' && (
                                <button
                                  type="button"
                                  disabled={isProcessing}
                                  onClick={() => void handleRejectAirtmPayment(payment)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-rose-300 border border-slate-800 hover:border-rose-800 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  Reject
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Tab 4: Agency Leads */}
      {activeTab === 'leads' && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={leadSearch}
                onChange={(e) => setLeadSearch(e.target.value)}
                placeholder="Search lead name, email, or service..."
                className="w-full pl-9 pr-3.5 py-2 text-xs input-obsidian rounded-lg"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 glass-card rounded-lg">
              {(['ALL', 'NEW', 'CONTACTED', 'CLOSED'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setLeadFilter(status)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    leadFilter === status
                      ? 'bg-white/10 text-white border border-cyan-400/30'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {status === 'ALL' ? 'All' : status}
                </button>
              ))}
            </div>
          </div>

          {/* CRM Integration Bar */}
          <div className="glass-card rounded-xl p-4 border border-cyan-500/20 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                  <Link2 className="w-3.5 h-3.5 text-cyan-400" />
                  CRM Sync Status
                </span>
                <span
                  className={
                    crmStatus?.hubspot.configured
                      ? 'text-[#10B981] font-medium'
                      : 'text-amber-300 font-medium'
                  }
                >
                  HubSpot:{' '}
                  {crmStatus?.hubspot.configured ? 'Connected via Server Secret' : 'Awaiting Secret'}
                </span>
                <span className="text-slate-600">|</span>
                <span
                  className={
                    crmStatus?.salesforce.configured
                      ? 'text-[#10B981] font-medium'
                      : 'text-amber-300 font-medium'
                  }
                >
                  Salesforce:{' '}
                  {crmStatus?.salesforce.configured
                    ? 'Connected via Server Secret'
                    : 'Awaiting Secret'}
                </span>
              </div>
              <p className="text-xs text-[#94A3B8]">
                Configure{' '}
                <code className="text-slate-300 font-mono">HUBSPOT_ACCESS_TOKEN</code>,{' '}
                <code className="text-slate-300 font-mono">SALESFORCE_INSTANCE_URL</code> +{' '}
                <code className="text-slate-300 font-mono">SALESFORCE_ACCESS_TOKEN</code> or{' '}
                <code className="text-slate-300 font-mono">SALESFORCE_WEBHOOK_URL</code> in{' '}
                <span className="text-slate-200">Settings &gt; Secrets</span>, or export CRM CSV anytime.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {(['hubspot', 'salesforce'] as const).map((target) => {
                const active = adminCrmTargets.includes(target);
                const label = target === 'hubspot' ? 'HubSpot' : 'Salesforce';
                return (
                  <button
                    key={target}
                    type="button"
                    onClick={() => toggleAdminCrmTarget(target)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200'
                        : 'bg-[#090D16] border-slate-800 text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {active ? `✓ ${label}` : label}
                  </button>
                );
              })}

              <button
                type="button"
                disabled={bulkSyncingCrm || filteredLeads.length === 0}
                onClick={() => void handleBulkSyncFilteredLeads()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg btn-cyan disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${bulkSyncingCrm ? 'animate-spin' : ''}`} />
                {bulkSyncingCrm ? 'Syncing...' : `Sync Filtered (${Math.min(filteredLeads.length, 20)})`}
              </button>

              <button
                type="button"
                disabled={filteredLeads.length === 0}
                onClick={handleExportLeadsCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-700 hover:border-slate-500 text-slate-200 hover:text-white disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#10B981]" />
                Export CRM CSV
              </button>
            </div>
          </div>

          <div className="glass-card rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 text-xs text-[#94A3B8]">
                    <th className="py-3 px-4 font-medium">Contact</th>
                    <th className="py-3 px-4 font-medium">Interest &amp; Budget</th>
                    <th className="py-3 px-4 font-medium">Scope Message</th>
                    <th className="py-3 px-4 font-medium">Submitted</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {filteredLeads.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 px-4 text-center text-[#94A3B8]">
                        No consultation leads found.
                      </td>
                    </tr>
                  ) : (
                    filteredLeads.map((lead) => {
                      const syncResults = crmSyncByLeadId[lead.id];
                      return (
                        <tr key={lead.id} className="hover:bg-white/[0.02] transition-colors align-top">
                          <td className="py-3.5 px-4">
                            <p className="font-medium text-white">{lead.name}</p>
                            <p className="text-xs text-[#94A3B8]">{lead.email}</p>
                            {lead.company && (
                              <p className="text-xs text-slate-500 mt-0.5">{lead.company}</p>
                            )}
                            {syncResults && (
                              <div className="mt-2 space-y-1 text-[11px]">
                                {(['hubspot', 'salesforce'] as const).map((target) => {
                                  const outcome = syncResults[target];
                                  if (!outcome) return null;
                                  const label = target === 'hubspot' ? 'HubSpot' : 'Salesforce';
                                  return (
                                    <p
                                      key={target}
                                      className={
                                        outcome.status === 'synced'
                                          ? 'text-[#10B981]'
                                          : outcome.status === 'not_configured'
                                            ? 'text-amber-300'
                                            : 'text-rose-400'
                                      }
                                    >
                                      {label}: {outcome.message}
                                    </p>
                                  );
                                })}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs">
                            <p className="text-slate-200 font-medium">{lead.serviceInterest}</p>
                            <p className="text-[#94A3B8] font-mono mt-0.5">{lead.budgetRange}</p>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#94A3B8] max-w-xs">
                            <p className="line-clamp-3 leading-relaxed">{lead.message}</p>
                          </td>
                          <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-[#94A3B8] whitespace-nowrap">
                            {lead.createdAt.toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="py-3.5 px-4 text-xs">
                            <span
                              className={
                                lead.status === 'NEW'
                                  ? 'text-cyan-300 font-medium'
                                  : lead.status === 'CONTACTED'
                                    ? 'text-[#F59E0B] font-medium'
                                    : 'text-[#10B981] font-medium'
                              }
                            >
                              {lead.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              <button
                                type="button"
                                disabled={syncingLeadId === lead.id || bulkSyncingCrm}
                                onClick={() => void handleSyncLeadToCrm(lead)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-cyan-500/35 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                              >
                                <Link2 className="w-3 h-3" />
                                {syncingLeadId === lead.id ? 'Syncing...' : 'Sync CRM'}
                              </button>
                              <select
                                aria-label={`Change status for ${lead.name}`}
                                value={lead.status}
                                onChange={(e) =>
                                  void handleLeadStatus(lead.id, e.target.value as LeadStatus)
                                }
                                className="px-2.5 py-1.5 text-xs input-obsidian rounded-md"
                              >
                                <option value="NEW">NEW</option>
                                <option value="CONTACTED">CONTACTED</option>
                                <option value="CLOSED">CLOSED</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => void handleDeleteLead(lead.id)}
                                aria-label={`Delete lead ${lead.name}`}
                                className="p-1.5 text-rose-400 hover:text-rose-300 border border-slate-800 hover:border-rose-800 rounded-md transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Tab 5: AI Assistant SaaS */}
      {activeTab === 'ai-saas' && (
        <section className="space-y-8">
          {/* Overview Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="glass-card rounded-xl p-5 border border-[#10B981]/20">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#94A3B8]">Total Active AI Users</p>
                <Users className="w-4 h-4 text-[#10B981]" />
              </div>
              <p className="font-mono tabular-nums text-2xl font-bold text-white mt-2">
                {aiMetrics.activeUsers}
              </p>
              <p className="text-[11px] text-[#10B981] mt-1">
                {mergedUserQuotas.length} registered accounts tracked
              </p>
            </div>

            <div className="glass-card rounded-xl p-5 border border-[#FBBF24]/20">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#94A3B8]">Total Messages Generated</p>
                <MessageSquare className="w-4 h-4 text-[#FBBF24]" />
              </div>
              <p className="font-mono tabular-nums text-2xl font-bold text-white mt-2">
                {aiMetrics.totalMessages.toLocaleString()}
              </p>
              <p className="text-[11px] text-[#FBBF24] mt-1">
                Across all assistant threads
              </p>
            </div>

            <div className="glass-card rounded-xl p-5 border border-slate-800/80">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#94A3B8]">Quota Usage Stats</p>
                <Bot className="w-4 h-4 text-[#10B981]" />
              </div>
              <p className="font-mono tabular-nums text-2xl font-bold text-white mt-2">
                {aiMetrics.totalQuotaUsed.toLocaleString()}{' '}
                <span className="text-sm font-normal text-[#94A3B8]">
                  / {aiMetrics.totalQuotaLimit.toLocaleString()}
                </span>
              </p>
              <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#10B981] to-[#FBBF24]"
                  style={{ width: `${aiMetrics.utilizationPct}%` }}
                />
              </div>
            </div>

            <div className="glass-card rounded-xl p-5 border border-slate-800/80">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#94A3B8]">Public AI Templates</p>
                <Bot className="w-4 h-4 text-[#FBBF24]" />
              </div>
              <p className="font-mono tabular-nums text-2xl font-bold text-white mt-2">
                {publicTemplates.length}
              </p>
              <p className="text-[11px] text-[#94A3B8] mt-1">
                {usingDefaultTemplates ? 'Showing default presets' : 'Synced to Firestore'}
              </p>
            </div>
          </div>

          {/* Template Manager */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  Public Template Manager
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Create, edit, or delete public AI Assistant templates visible to all GrowBizAI users.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {usingDefaultTemplates && (
                  <button
                    type="button"
                    disabled={seedingTemplates}
                    onClick={() => void handleSeedDefaultTemplates()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold btn-secondary-glass rounded-lg whitespace-nowrap"
                  >
                    <Database className="w-3.5 h-3.5 text-[#FBBF24]" />
                    {seedingTemplates ? 'Publishing...' : 'Publish Default Templates'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={openNewTemplate}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold btn-primary-glow rounded-lg whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  New Public Template
                </button>
              </div>
            </div>

            <div className="glass-card rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800/80 text-xs text-[#94A3B8]">
                      <th className="py-3 px-4 font-medium">Template Name</th>
                      <th className="py-3 px-4 font-medium">Role Title</th>
                      <th className="py-3 px-4 font-medium">System Instructions</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-sm">
                    {publicTemplates.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 px-4 text-center text-[#94A3B8]">
                          No public assistant templates found.
                        </td>
                      </tr>
                    ) : (
                      publicTemplates.map((tpl) => (
                        <tr key={tpl.id} className="hover:bg-white/[0.02] transition-colors align-top">
                          <td className="py-3.5 px-4">
                            <p className="font-medium text-white">{tpl.name}</p>
                            <p className="text-[11px] font-mono text-[#10B981] mt-0.5">{tpl.id}</p>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#FBBF24] font-medium">
                            {tpl.role_title}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#94A3B8] max-w-md">
                            <p className="line-clamp-2 leading-relaxed">{tpl.system_prompt}</p>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditTemplate(tpl)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs btn-secondary-glass rounded-md"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteTemplate(tpl)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-rose-300 border border-slate-800 hover:border-rose-800 rounded-md transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* User Quota & Access Control */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  User Quota &amp; Access Control
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Assign AI plan tiers, adjust monthly message limits, reset usage, or toggle AI workspace access.{' '}
                  <Link
                    to="/pricing#ai-assistant-plans"
                    className="text-[#10B981] hover:text-[#FBBF24] underline ml-1"
                  >
                    View Public AI Plans
                  </Link>
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={quotaSearch}
                  onChange={(e) => setQuotaSearch(e.target.value)}
                  placeholder="Search user name, email, or tier..."
                  className="w-full pl-9 pr-3.5 py-2 text-xs input-obsidian rounded-lg"
                />
              </div>
            </div>

            <div className="glass-card rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800/80 text-xs text-[#94A3B8]">
                      <th className="py-3 px-4 font-medium">User / Client</th>
                      <th className="py-3 px-4 font-medium">Plan Tier</th>
                      <th className="py-3 px-4 font-medium">Monthly Limit</th>
                      <th className="py-3 px-4 font-medium">Messages Used</th>
                      <th className="py-3 px-4 font-medium">Access</th>
                      <th className="py-3 px-4 font-medium text-right">Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-sm">
                    {mergedUserQuotas.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 px-4 text-center text-[#94A3B8]">
                          No registered GrowBizAI users found yet.
                        </td>
                      </tr>
                    ) : (
                      mergedUserQuotas.map((row) => {
                        const draft = getDraftForRow(row);
                        const isSaving = savingQuotaUid === row.user_id;
                        const usagePct =
                          row.monthly_limit > 0
                            ? Math.min(100, Math.round((row.messages_used / row.monthly_limit) * 100))
                            : 100;
                        return (
                          <tr key={row.user_id} className="hover:bg-white/[0.02] transition-colors">
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2">
                                <p className="font-medium text-white">{row.user_name}</p>
                                {(adminUserIds.has(row.user_id) || isSuperAdminEmail(row.user_email)) && (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#FBBF24]/15 text-[#FBBF24] border border-[#FBBF24]/30">
                                    Super Admin
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#94A3B8]">{row.user_email}</p>
                            </td>
                            <td className="py-3.5 px-4">
                              <select
                                aria-label={`Plan tier for ${row.user_email}`}
                                value={draft.plan_tier}
                                onChange={(e) =>
                                  handleQuotaDraftTierChange(row, e.target.value as AIPlanTier)
                                }
                                className="px-2.5 py-1.5 text-xs input-obsidian rounded-md"
                              >
                                <option value="Free">Free (25/mo)</option>
                                <option value="Pro">Pro (1,000/mo)</option>
                                <option value="AgencyClient">AgencyClient (5,000/mo)</option>
                              </select>
                            </td>
                            <td className="py-3.5 px-4">
                              <input
                                type="number"
                                min={0}
                                max={1000000}
                                aria-label={`Monthly limit for ${row.user_email}`}
                                value={draft.monthly_limit}
                                onChange={(e) =>
                                  handleQuotaDraftLimitChange(row, Number(e.target.value))
                                }
                                className="w-24 px-2.5 py-1.5 text-xs input-obsidian rounded-md font-mono tabular-nums"
                              />
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2">
                                <span className="font-mono tabular-nums text-xs text-white">
                                  {row.messages_used} / {row.monthly_limit}
                                </span>
                                <span className="text-[11px] text-[#94A3B8]">({usagePct}%)</span>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-xs">
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() =>
                                  void handleSaveUserQuota(row, { is_enabled: !row.is_enabled })
                                }
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors ${
                                  row.is_enabled
                                    ? 'text-[#10B981] border-[#10B981]/40 bg-[#10B981]/10 hover:bg-[#10B981]/20'
                                    : 'text-rose-300 border-rose-800/60 bg-rose-950/30 hover:bg-rose-950/50'
                                }`}
                              >
                                {row.is_enabled ? (
                                  <>
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    Enabled
                                  </>
                                ) : (
                                  <>
                                    <ShieldOff className="w-3.5 h-3.5" />
                                    Disabled
                                  </>
                                )}
                              </button>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <div className="inline-flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => void handleSaveUserQuota(row)}
                                  className="px-3 py-1.5 text-xs font-semibold btn-primary-glow disabled:opacity-50 rounded-md whitespace-nowrap"
                                >
                                  {isSaving ? 'Saving...' : 'Apply'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isSaving || row.messages_used === 0}
                                  onClick={() =>
                                    void handleSaveUserQuota(row, { messages_used: 0 })
                                  }
                                  title="Reset monthly usage counter to 0"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs btn-secondary-glass disabled:opacity-40 rounded-md whitespace-nowrap"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  Reset
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Product Create/Edit Modal */}
      {productModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl glass-modal rounded-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80">
              <h2 className="font-display text-lg font-semibold text-white">
                {editingProductId ? 'Edit SaaS Product' : 'Add SaaS Product'}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="p-2 text-[#94A3B8] hover:text-white rounded-lg hover:bg-white/5 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProduct} className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={prodForm.name}
                    onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm input-obsidian rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Slug *</label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={prodForm.slug}
                    onChange={(e) => setProdForm({ ...prodForm, slug: e.target.value })}
                    placeholder="medicore-hms"
                    className="w-full px-3 py-2 text-sm input-obsidian rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Category *</label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={prodForm.category}
                    onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}
                    className="w-full px-3 py-2 text-sm input-obsidian rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Starting Price (USD) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={prodForm.startingPrice}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, startingPrice: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm input-obsidian rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Status *</label>
                  <select
                    value={prodForm.status}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, status: e.target.value as ProductStatus })
                    }
                    className="w-full px-3 py-2 text-sm input-obsidian rounded-lg"
                  >
                    <option value="LIVE">LIVE</option>
                    <option value="COMING_SOON">COMING_SOON</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Tagline *</label>
                <input
                  type="text"
                  required
                  maxLength={180}
                  value={prodForm.tagline}
                  onChange={(e) => setProdForm({ ...prodForm, tagline: e.target.value })}
                  className="w-full px-3 py-2 text-sm input-obsidian rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Description *</label>
                <textarea
                  rows={3}
                  required
                  maxLength={1500}
                  value={prodForm.description}
                  onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                  className="w-full px-3 py-2 text-sm input-obsidian rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Demo URL *</label>
                  <input
                    type="text"
                    required
                    maxLength={300}
                    value={prodForm.demoUrl}
                    onChange={(e) => setProdForm({ ...prodForm, demoUrl: e.target.value })}
                    className="w-full px-3 py-2 text-sm input-obsidian rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">App URL *</label>
                  <input
                    type="text"
                    required
                    maxLength={300}
                    value={prodForm.appUrl}
                    onChange={(e) => setProdForm({ ...prodForm, appUrl: e.target.value })}
                    className="w-full px-3 py-2 text-sm input-obsidian rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Image Asset *</label>
                <select
                  value={prodForm.imageUrl}
                  onChange={(e) => setProdForm({ ...prodForm, imageUrl: e.target.value })}
                  className="w-full px-3 py-2 text-sm input-obsidian rounded-lg"
                >
                  {IMAGE_PRESETS.map((preset) => (
                    <option key={preset.url} value={preset.url}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Key Highlights (one per line, max 8)
                </label>
                <textarea
                  rows={3}
                  value={prodHighlightsText}
                  onChange={(e) => setProdHighlightsText(e.target.value)}
                  className="w-full px-3 py-2 text-sm input-obsidian rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium btn-secondary-glass rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-5 py-2 text-xs font-semibold btn-primary-glow disabled:opacity-50 rounded-lg"
                >
                  {savingProduct ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Plan Create/Edit Modal */}
      {planModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg glass-modal rounded-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80">
              <h2 className="font-display text-lg font-semibold text-white">
                {editingPlanId ? 'Edit Pricing Plan' : 'Add Pricing Plan'}
              </h2>
              <button
                type="button"
                onClick={() => setPlanModalOpen(false)}
                className="p-2 text-[#94A3B8] hover:text-white rounded-lg hover:bg-white/5 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSavePlan} className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Plan Name *</label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={planForm.name}
                    onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm input-obsidian rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Category *</label>
                  <select
                    value={planForm.category}
                    onChange={(e) =>
                      setPlanForm({ ...planForm, category: e.target.value as PlanCategory })
                    }
                    className="w-full px-3 py-2 text-sm input-obsidian rounded-lg"
                  >
                    <option value="SAAS">SAAS</option>
                    <option value="AGENCY">AGENCY</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Target Audience *</label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={planForm.audience}
                  onChange={(e) => setPlanForm({ ...planForm, audience: e.target.value })}
                  className="w-full px-3 py-2 text-sm input-obsidian rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Monthly USD</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={planForm.monthlyPrice}
                    onChange={(e) =>
                      setPlanForm({ ...planForm, monthlyPrice: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm input-obsidian rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Yearly/mo</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={planForm.yearlyPrice}
                    onChange={(e) =>
                      setPlanForm({ ...planForm, yearlyPrice: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm input-obsidian rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Trial Days</label>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    required
                    value={planForm.trialDays}
                    onChange={(e) =>
                      setPlanForm({ ...planForm, trialDays: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm input-obsidian rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Sort Order</label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    required
                    value={planForm.sortOrder}
                    onChange={(e) =>
                      setPlanForm({ ...planForm, sortOrder: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm input-obsidian rounded-lg font-mono"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={planForm.isPopular}
                  onChange={(e) => setPlanForm({ ...planForm, isPopular: e.target.checked })}
                  className="rounded border-slate-700 bg-[#051028] text-indigo-600"
                />
                <span>Highlight as Most Popular tier on Pricing page</span>
              </label>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Included Features (one per line)
                </label>
                <textarea
                  rows={4}
                  value={planFeaturesText}
                  onChange={(e) => setPlanFeaturesText(e.target.value)}
                  className="w-full px-3 py-2 text-sm input-obsidian rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPlanModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium btn-secondary-glass rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPlan}
                  className="px-5 py-2 text-xs font-semibold btn-primary-glow disabled:opacity-50 rounded-lg"
                >
                  {savingPlan ? 'Saving...' : 'Save Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Public AI Template Create/Edit Modal */}
      {templateModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg glass-modal rounded-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80">
              <h2 className="font-display text-lg font-semibold text-white">
                {editingTemplateId ? 'Edit Public AI Template' : 'Create Public AI Template'}
              </h2>
              <button
                type="button"
                onClick={() => setTemplateModalOpen(false)}
                className="p-2 text-[#94A3B8] hover:text-white rounded-lg hover:bg-white/5 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveTemplate} className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Assistant Name *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={templateForm.name}
                    onChange={(e) => setTemplateForm({ ...templateForm, name: e.target.value })}
                    placeholder="Executive Assistant"
                    className="w-full px-3 py-2 text-sm input-obsidian rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Role Title *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={templateForm.role_title}
                    onChange={(e) =>
                      setTemplateForm({ ...templateForm, role_title: e.target.value })
                    }
                    placeholder="Strategic Chief of Staff"
                    className="w-full px-3 py-2 text-sm input-obsidian rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  System Prompt / Custom Instructions *
                </label>
                <textarea
                  rows={5}
                  required
                  minLength={5}
                  maxLength={4000}
                  value={templateForm.system_prompt}
                  onChange={(e) =>
                    setTemplateForm({ ...templateForm, system_prompt: e.target.value })
                  }
                  placeholder="Define the assistant's tone, expertise, and formatting rules..."
                  className="w-full px-3 py-2 text-sm input-obsidian rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Welcome Message *
                </label>
                <textarea
                  rows={2}
                  required
                  minLength={1}
                  maxLength={500}
                  value={templateForm.welcome_message}
                  onChange={(e) =>
                    setTemplateForm({ ...templateForm, welcome_message: e.target.value })
                  }
                  placeholder="Greeting displayed when a user starts a new thread..."
                  className="w-full px-3 py-2 text-sm input-obsidian rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setTemplateModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium btn-secondary-glass rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTemplate}
                  className="px-5 py-2 text-xs font-semibold btn-primary-glow disabled:opacity-50 rounded-lg"
                >
                  {savingTemplate ? 'Saving...' : 'Save Public Template'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

