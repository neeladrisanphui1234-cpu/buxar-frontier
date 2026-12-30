import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
// Scope configured via set_up_oauth: Google Tasks
provider.addScope('https://www.googleapis.com/auth/tasks');

let isSigningIn = false;
// In-memory access token cache ONLY (never persisted to localStorage/sessionStorage)
let cachedAccessToken: string | null = null;

export const initWorkspaceAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const googleWorkspaceSignIn = async (): Promise<{
  user: User;
  accessToken: string;
} | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to obtain Google Workspace access token from sign-in.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getWorkspaceAccessToken = (): string | null => cachedAccessToken;

export const logoutWorkspace = async (): Promise<void> => {
  await auth.signOut();
  cachedAccessToken = null;
};

// ---------------- Google Tasks REST API ----------------

export interface GoogleTaskList {
  id: string;
  title: string;
}

export interface GoogleTaskItem {
  id: string;
  title: string;
  notes?: string;
  status: 'needsAction' | 'completed';
  due?: string;
}

export async function fetchGoogleTaskLists(token: string): Promise<GoogleTaskList[]> {
  const res = await fetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Google Tasks error (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();
  return (data.items ?? []) as GoogleTaskList[];
}

export async function fetchGoogleTasks(token: string, listId: string): Promise<GoogleTaskItem[]> {
  const res = await fetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks?showCompleted=true&maxResults=40`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok) {
    throw new Error(`Google Tasks list error (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();
  return (data.items ?? []) as GoogleTaskItem[];
}

export async function createGoogleTask(
  token: string,
  listId: string,
  title: string,
  notes?: string
): Promise<GoogleTaskItem> {
  const res = await fetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title, notes }),
    }
  );
  if (!res.ok) {
    throw new Error(`Create task failed (${res.status}): ${await res.text()}`);
  }
  return (await res.json()) as GoogleTaskItem;
}

export async function updateGoogleTaskStatus(
  token: string,
  listId: string,
  task: GoogleTaskItem,
  completed: boolean
): Promise<GoogleTaskItem> {
  const res = await fetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(task.id)}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        status: completed ? 'completed' : 'needsAction',
      }),
    }
  );
  if (!res.ok) {
    throw new Error(`Update task failed (${res.status}): ${await res.text()}`);
  }
  return (await res.json()) as GoogleTaskItem;
}

export async function deleteGoogleTask(
  token: string,
  listId: string,
  taskId: string
): Promise<void> {
  const res = await fetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok) {
    throw new Error(`Delete task failed (${res.status}): ${await res.text()}`);
  }
}

// ---------------- Google Keep Enterprise API Probe ----------------
// Google Keep API (keep.googleapis.com) requires Google Workspace enterprise domain-wide delegation.
// We expose a safe probe/sync helper that falls back to local Field Dossiers for consumer Gmail users.
export async function tryFetchKeepNotes(token: string): Promise<{ supported: boolean; notes: Array<{ name: string; title: string; body?: { text?: { text?: string } } }> }> {
  try {
    const res = await fetch('https://keep.googleapis.com/v1/notes', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      return { supported: false, notes: [] };
    }
    const data = await res.json();
    return { supported: true, notes: data.notes ?? [] };
  } catch {
    return { supported: false, notes: [] };
  }
}
