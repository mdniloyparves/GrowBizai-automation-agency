import { jsPDF } from 'jspdf';

export interface RoiPdfReportData {
  presetId: string;
  presetLabel: string;
  presetDescription: string;
  planLabel: string;
  planShortLabel: string;
  planMonthlyCost: number;
  teamSize: number;
  weeklyHoursPerPerson: number;
  hourlyRate: number;
  automationPct: number;
  manualMonthlyHours: number;
  manualMonthlyCost: number;
  hoursSavedMonthly: number;
  hoursSavedYearly: number;
  grossMonthlySavings: number;
  netMonthlySavings: number;
  annualNetSavings: number;
  fteReclaimed: number;
  roiPercent: number;
  paybackDays: number;
  postAutomationMonthlyCost: number;
  retainedSharePct: number;
}

function formatSignedUsd(amount: number): string {
  const absFormatted = Math.abs(Math.round(amount)).toLocaleString('en-US');
  return amount >= 0 ? `$${absFormatted}` : `-$${absFormatted}`;
}

export function exportRoiSummaryPdf(data: RoiPdfReportData): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2; // 178mm

  // ---------------------------------------------------------------------------
  // 1. Deep Navy Header Band with Gold Accent Rule
  // ---------------------------------------------------------------------------
  doc.setFillColor(6, 11, 25); // #060B19
  doc.rect(0, 0, pageWidth, 42, 'F');

  doc.setFillColor(251, 191, 36); // #FBBF24
  doc.rect(0, 42, pageWidth, 1.4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.text('GrowBizAI', marginX, 17);

  doc.setTextColor(16, 185, 129); // #10B981
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('AI Automation ROI Summary Report', marginX, 25);

  doc.setTextColor(148, 163, 184); // #94A3B8
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const generatedOn = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  doc.text(`Generated ${generatedOn}`, pageWidth - marginX, 16, { align: 'right' });
  doc.text(`Workflow: ${data.presetLabel}`, pageWidth - marginX, 22, { align: 'right' });
  doc.text(`Tier: ${data.planLabel}`, pageWidth - marginX, 28, { align: 'right' });

  doc.setTextColor(203, 213, 225);
  doc.setFontSize(8);
  const descLines = doc.splitTextToSize(data.presetDescription, contentWidth) as string[];
  doc.text(descLines[0] ?? '', marginX, 35);

  // ---------------------------------------------------------------------------
  // 2. Hero Financial Highlight Card
  // ---------------------------------------------------------------------------
  const heroY = 52;
  const heroH = 38;
  doc.setFillColor(248, 250, 252); // #F8FAFC
  doc.setDrawColor(203, 213, 225); // #CBD5E1
  doc.setLineWidth(0.35);
  doc.roundedRect(marginX, heroY, contentWidth, heroH, 3, 3, 'FD');

  doc.setTextColor(5, 150, 105); // #059669
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('PROJECTED NET MONTHLY SAVINGS', marginX + 7, heroY + 9);

  doc.setTextColor(180, 83, 9); // #B45309
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  const roiLabel =
    data.roiPercent > 0
      ? `${data.roiPercent.toLocaleString('en-US')}% Estimated Monthly ROI`
      : 'Custom Enterprise Scope';
  doc.text(roiLabel, pageWidth - marginX - 7, heroY + 9, { align: 'right' });

  doc.setTextColor(15, 23, 42); // #0F172A
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  const monthlyText = `${formatSignedUsd(data.netMonthlySavings)} /mo`;
  doc.text(monthlyText, marginX + 7, heroY + 22);

  doc.setTextColor(71, 85, 105); // #475569
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `${formatSignedUsd(data.annualNetSavings)} projected net annual savings after subtracting ${data.planLabel}.`,
    marginX + 7,
    heroY + 31,
  );

  // ---------------------------------------------------------------------------
  // 3. Three Key Operational & Financial Metric Cards
  // ---------------------------------------------------------------------------
  const cardsY = 98;
  const cardGap = 4;
  const cardWidth = (contentWidth - cardGap * 2) / 3;
  const cardHeight = 32;

  const metricCards = [
    {
      label: 'HOURS RECLAIMED',
      value: `${data.hoursSavedMonthly.toLocaleString('en-US')} hrs/mo`,
      sub: `${data.hoursSavedYearly.toLocaleString('en-US')} hrs/yr (${data.fteReclaimed.toFixed(1)} FTE)`,
      accent: [5, 150, 105] as const,
    },
    {
      label: 'GROSS LABOR SAVED',
      value: `$${data.grossMonthlySavings.toLocaleString('en-US')} /mo`,
      sub: `vs $${data.manualMonthlyCost.toLocaleString('en-US')} current spend`,
      accent: [180, 83, 9] as const,
    },
    {
      label: 'PAYBACK PERIOD',
      value: `${data.paybackDays} ${data.paybackDays === 1 ? 'day' : 'days'}`,
      sub: `Based on ${data.automationPct}% coverage`,
      accent: [5, 150, 105] as const,
    },
  ];

  metricCards.forEach((card, idx) => {
    const x = marginX + idx * (cardWidth + cardGap);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.35);
    doc.roundedRect(x, cardsY, cardWidth, cardHeight, 2.5, 2.5, 'FD');

    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text(card.label, x + 5, cardsY + 8);

    doc.setTextColor(card.accent[0], card.accent[1], card.accent[2]);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text(card.value, x + 5, cardsY + 18);

    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(card.sub, x + 5, cardsY + 26);
  });

  // ---------------------------------------------------------------------------
  // 4. Before vs. After Cost Comparison Chart
  // ---------------------------------------------------------------------------
  const chartY = 142;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Monthly Cost Comparison', marginX, chartY);

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(marginX, chartY + 3, pageWidth - marginX, chartY + 3);

  // Bar 1: Current Manual Cost
  const bar1Y = chartY + 11;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Current Monthly Manual Cost', marginX, bar1Y);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(
    `$${data.manualMonthlyCost.toLocaleString('en-US')}/mo (${data.manualMonthlyHours.toLocaleString('en-US')} hrs)`,
    pageWidth - marginX,
    bar1Y,
    { align: 'right' },
  );

  doc.setFillColor(100, 116, 139);
  doc.roundedRect(marginX, bar1Y + 3, contentWidth, 4.5, 2, 2, 'F');

  // Bar 2: Projected Cost with GrowBizAI
  const bar2Y = bar1Y + 16;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(5, 150, 105);
  doc.text(`Projected Cost With GrowBizAI (${data.planShortLabel})`, marginX, bar2Y);
  doc.text(
    `$${data.postAutomationMonthlyCost.toLocaleString('en-US')}/mo (${data.retainedSharePct}% of baseline)`,
    pageWidth - marginX,
    bar2Y,
    { align: 'right' },
  );

  doc.setFillColor(226, 232, 240);
  doc.roundedRect(marginX, bar2Y + 3, contentWidth, 4.5, 2, 2, 'F');

  const fillWidth = Math.max(6, (contentWidth * Math.min(100, Math.max(4, data.retainedSharePct))) / 100);
  doc.setFillColor(16, 185, 129);
  doc.roundedRect(marginX, bar2Y + 3, fillWidth, 4.5, 2, 2, 'F');

  // ---------------------------------------------------------------------------
  // 5. Calculation Assumptions & Scope Table
  // ---------------------------------------------------------------------------
  const tableY = 186;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Calculation Assumptions & Scope', marginX, tableY);

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(marginX, tableY + 3, pageWidth - marginX, tableY + 3);

  const rows: Array<[string, string]> = [
    ['Workflow Focus', data.presetLabel],
    [
      'Team Members Handling Manual Tasks',
      `${data.teamSize} ${data.teamSize === 1 ? 'person' : 'people'}`,
    ],
    [
      'Manual Work per Person',
      `${data.weeklyHoursPerPerson} hrs/week (${data.manualMonthlyHours.toLocaleString('en-US')} total hrs/mo)`,
    ],
    ['Fully Loaded Hourly Labor Rate', `$${data.hourlyRate}/hr`],
    ['Estimated AI Automation Coverage', `${data.automationPct}%`],
    ['Selected GrowBizAI Tier', data.planLabel],
    [
      'Projected Annual Cost Reduction',
      `${formatSignedUsd(data.annualNetSavings)}/yr net of platform fee`,
    ],
  ];

  let rowY = tableY + 7;
  const rowH = 9.5;
  rows.forEach(([label, value], index) => {
    if (index % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(marginX, rowY, contentWidth, rowH, 'F');
    }
    doc.setDrawColor(241, 245, 249);
    doc.setLineWidth(0.25);
    doc.line(marginX, rowY + rowH, pageWidth - marginX, rowY + rowH);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(label, marginX + 4, rowY + 6.3);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(value, pageWidth - marginX - 4, rowY + 6.3, { align: 'right' });

    rowY += rowH;
  });

  // ---------------------------------------------------------------------------
  // 6. Footer
  // ---------------------------------------------------------------------------
  const footerY = pageHeight - 16;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.line(marginX, footerY - 5, pageWidth - marginX, footerY - 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'GrowBizAI Venture Studio · Book an architecture audit at growbizaiautomation@gmail.com',
    marginX,
    footerY,
  );
  doc.text('Page 1 of 1', pageWidth - marginX, footerY, { align: 'right' });

  const safeSlug = data.presetId.replace(/[^a-z0-9-]+/gi, '-').replace(/^-|-$/g, '') || 'workflow';
  doc.save(`GrowBizAI-ROI-Report-${safeSlug}.pdf`);
}
