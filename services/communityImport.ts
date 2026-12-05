import { localDB } from './localDB';
import { supabase } from './supabase';

export const communityContentLabels = {
  questions: 'Questões',
  flashcards: 'Flashcards',
  summaries: 'Resumos',
};

export type CommunityContentType = keyof typeof communityContentLabels;
export type CommunityBanks = Partial<Record<CommunityContentType, { name: string; count: number }[]>>;

export async function getCommunityBanks(friendId: string, signal: AbortSignal): Promise<CommunityBanks> {
  const { data, error } = await supabase.rpc('community_content', { friend_id: friendId }).abortSignal(signal);
  if (error) throw new Error(error.message);
  return data;
}

export async function importCommunityBanks(friendId: string, type: CommunityContentType, banks: string[]) {
  const { data, error } = await supabase.rpc('community_content', {
    friend_id: friendId,
    content_type: type,
    selected_banks: banks,
  });
  if (error) throw new Error(error.message);
  return data as { imported: number; ids: string[] };
}

export async function cacheImportedCommunityItems(type: CommunityContentType, userId: string, ids: string[]) {
  if (!ids.length) return;
  const ownerColumn = type === 'questions' ? 'created_by' : 'user_id';
  const rows = [];
  for (let offset = 0; offset < ids.length; offset += 100) {
    const batch = ids.slice(offset, offset + 100);
    const { data, error } = await supabase.from(type).select('*').eq(ownerColumn, userId).in('id', batch);
    if (error) throw new Error(error.message);
    if (data.length !== batch.length) throw new Error('O banco ainda está sendo atualizado.');
    rows.push(...data);
  }
  await localDB.cacheCommunityItems(type, rows);
}
