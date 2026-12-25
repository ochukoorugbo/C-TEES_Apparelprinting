import { maxPrintPositions, printPositions, type Category } from '#lib/data.ts'
import { db } from './supabase.ts'

export class CategoryError extends Error {}

export type CategoryDetails = { name: Category; positions: string[] }

/** Postgres and the REST API's codes for a column that doesn't exist: the print positions migration hasn't been run. */
const isMissingColumn = (error: { code?: string }) => error.code === '42703' || error.code === 'PGRST204'

/** Categories in display order, with the print positions customers can choose for their products. */
export async function listCategories(): Promise<CategoryDetails[]> {
  const { data, error } = await db.from('categories').select('name, print_positions').order('sort_order').order('name')
  if (!error) return data.map((row) => ({ name: row.name, positions: row.print_positions }))
  if (!isMissingColumn(error)) throw new Error(`Could not load categories: ${error.message}`)
  // Keep the shop open until the migration is run: every category offers the standard positions.
  const { data: names, error: namesError } = await db.from('categories').select('name').order('sort_order').order('name')
  if (namesError) throw new Error(`Could not load categories: ${namesError.message}`)
  return names.map((row) => ({ name: row.name, positions: printPositions }))
}

const tidy = (input: string) => input.trim().replace(/\s+/g, ' ')

/** Tidies the chosen positions and drops repeats. Throws CategoryError with a message for the admin. */
function parsePositions(input: string[]) {
  const positions = input.map(tidy).filter((p, i, all) => p && all.findIndex((x) => x.toLowerCase() === p.toLowerCase()) === i)
  if (!positions.length) throw new CategoryError('Choose at least one print position.')
  if (positions.length > maxPrintPositions) throw new CategoryError(`Choose up to ${maxPrintPositions} print positions.`)
  if (positions.some((p) => p.length < 2 || p.length > 30)) throw new CategoryError('Print position names need 2–30 characters.')
  return positions
}

const saveError = (error: { code?: string; message: string }) =>
  isMissingColumn(error)
    ? new CategoryError('The database needs an update first: run 20261225120000_category_print_positions.sql in Supabase.')
    : new Error(error.message)

/** Adds a category at the end of the list. Throws CategoryError with a message for the admin. */
export async function addCategory(input: string, positionInput: string[]) {
  const name = tidy(input)
  if (name.length < 2 || name.length > 40) throw new CategoryError('Enter a category name (2–40 characters).')
  const positions = parsePositions(positionInput)
  const { data: existing, error: readError } = await db.from('categories').select('name, sort_order')
  if (readError) throw new Error(readError.message)
  if (existing.some((c) => c.name.toLowerCase() === name.toLowerCase())) throw new CategoryError(`“${name}” already exists.`)
  const sortOrder = Math.max(0, ...existing.map((c) => c.sort_order)) + 1
  const { error } = await db.from('categories').insert({ name, sort_order: sortOrder, print_positions: positions })
  if (error) throw saveError(error)
  return name
}

/** Changes where a category's products can be printed. Orders already placed keep their positions. */
export async function setCategoryPositions(name: string, positionInput: string[]) {
  const positions = parsePositions(positionInput)
  const { data, error } = await db.from('categories').update({ print_positions: positions }).eq('name', name).select('name')
  if (error) throw saveError(error)
  if (!data.length) throw new CategoryError('That category no longer exists. Refresh the page.')
}

/** Deletes a category that no product uses. */
export async function deleteCategory(name: string) {
  const { count, error: countError } = await db.from('products').select('id', { count: 'exact', head: true }).eq('category', name)
  if (countError) throw new Error(countError.message)
  if (count) throw new CategoryError(`“${name}” is used by ${count} ${count === 1 ? 'product' : 'products'}. Move them to another category first.`)
  const { error } = await db.from('categories').delete().eq('name', name)
  if (error) throw new Error(error.message)
}
