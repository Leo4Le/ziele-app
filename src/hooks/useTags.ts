import { useCallback, useEffect, useState } from 'react'
import { cachedRows } from '../lib/offline'
import { supabase } from '../lib/supabase'
import type { Tag } from '../types'
import { useRunner } from './useRunner'

/** All tags of the user (cached offline, refreshed after sync). */
export function useTags() {
  const [tags, setTags] = useState<Tag[]>([])
  const load = useCallback(async () => {
    const r = await cachedRows<Tag>('tags', 'tags', supabase.from('tags').select('*').order('name'))
    if (!r.error) setTags(r.data)
    return r
  }, [])
  const { reload, run, busy, error } = useRunner(load)
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetching from Supabase
    void reload()
  }, [reload])
  return { tags, run, busy, error }
}
