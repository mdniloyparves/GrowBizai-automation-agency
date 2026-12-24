import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';

interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
  firestoreDatabaseId?: string;
}

export const DEFAULT_FIREBASE_CONFIG: FirebaseClientConfig = {
  apiKey: 'AIzaSyAuLf0yvnTxjKA6mVyqw5Qpx8n88A2xOVk',
  authDomain: 'cyberguard-ai-fb349.firebaseapp.com',
  projectId: 'cyberguard-ai-fb349',
  storageBucket: 'cyberguard-ai-fb349.firebasestorage.app',
  messagingSenderId: '94564336013',
  appId: '1:94564336013:web:f855aa6fdaafa8a6dc3dc4',
  measurementId: 'G-H97WB1SWNW',
};

function resolveFirebaseConfig(): { config: FirebaseClientConfig | null; isMockMode: boolean } {
  const envApiKey = (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined)?.trim();
  const envProjectId = (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined)?.trim();
  const envAuthDomain = (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined)?.trim();
  const envAppId = (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined)?.trim();

  if (envApiKey && envProjectId && envAuthDomain && envAppId) {
    return {
      config: {
        apiKey: envApiKey,
        authDomain: envAuthDomain,
        projectId: envProjectId,
        storageBucket:
          (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined)?.trim() ||
          `${envProjectId}.firebasestorage.app`,
        messagingSenderId:
          (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined)?.trim() || '',
        appId: envAppId,
        measurementId:
          (import.meta.env.VITE_FIREBASE_MEASUREMENT_ID as string | undefined)?.trim() || undefined,
        firestoreDatabaseId:
          (import.meta.env.VITE_FIREBASE_DATABASE_ID as string | undefined)?.trim() || undefined,
      },
      isMockMode: false,
    };
  }

  return {
    config: {
      ...DEFAULT_FIREBASE_CONFIG,
      firestoreDatabaseId:
        (import.meta.env.VITE_FIREBASE_DATABASE_ID as string | undefined)?.trim() || undefined,
    },
    isMockMode: false,
  };
}

const resolved = resolveFirebaseConfig();
export const isMockMode = resolved.isMockMode;

let app: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;

if (resolved.config) {
  app = initializeApp(resolved.config);
  dbInstance = resolved.config.firestoreDatabaseId
    ? getFirestore(app, resolved.config.firestoreDatabaseId)
    : getFirestore(app);
  authInstance = getAuth(app);
}

export const db = dbInstance;
export const auth = authInstance;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: authInstance?.currentUser?.uid ?? null,
      email: authInstance?.currentUser?.email ?? null,
      emailVerified: authInstance?.currentUser?.emailVerified ?? null,
      isAnonymous: authInstance?.currentUser?.isAnonymous ?? null,
      tenantId: authInstance?.currentUser?.tenantId ?? null,
      providerInfo:
        authInstance?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  if (!dbInstance) return;
  try {
    await getDocFromServer(doc(dbInstance, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration: client is offline.');
    }
  }
}

void testConnection();
