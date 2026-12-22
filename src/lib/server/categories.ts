import type { Category } from '#lib/data.ts'
import { db } from './supabase.ts'

export class CategoryError extends Error {}

/** Category names in display order. */
export async function listCategories(): Promise<Category[]> {
  const { data, error } = await db.from('categories').select('name').order('sort_order').order('name')
  if (error) throw new Error(`Could not load categories: ${error.message}`)
  return data.map((row) => row.name)
}

/** Adds a category at the end of the list. Throws CategoryError with a message for the admin. */
export async function addCategory(input: string) {
  const name = input.trim().replace(/\s+/g, ' ')
  if (name.length < 2 || name.length > 40) throw new CategoryError('Enter a category name (2–40 characters).')
  const { data: existing, error: readError } = await db.from('categories').select('name, sort_order')
  if (readError) throw new Error(readError.message)
  if (existing.some((c) => c.name.toLowerCase() === name.toLowerCase())) throw new CategoryError(`“${name}” already exists.`)
  const sortOrder = Math.max(0, ...existing.map((c) => c.sort_order)) + 1
  const { error } = await db.from('categories').insert({ name, sort_order: sortOrder })
  if (error) throw new Error(error.message)
  return name
}

/** Deletes a category that no product uses. */
export async function deleteCategory(name: string) {
  const { count, error: countError } = await db.from('products').select('id', { count: 'exact', head: true }).eq('category', name)
  if (countError) throw new Error(countError.message)
  if (count) throw new CategoryError(`“${name}” is used by ${count} ${count === 1 ? 'product' : 'products'}. Move them to another category first.`)
  const { error } = await db.from('categories').delete().eq('name', name)
  if (error) throw new Error(error.message)
}
