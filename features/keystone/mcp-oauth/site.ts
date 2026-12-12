/**
 * MCP OAuth settings for this repo: the only file in mcp-oauth/ that differs
 * between family members. No env vars of its own.
 */

/** Shown as "Connect ChatGPT to …"; null uses the request host. */
export async function siteDisplayName(context: any): Promise<string | null> {
  const settings = await context.sudo().prisma.storeSettings.findFirst({ select: { name: true } })
  return settings?.name || null
}

/** Guests can always create an account here (User create is public; roles are stripped). */
export function allowAccountCreation(): boolean {
  return true
}

/** Staff are people whose role opens the dashboard. */
export function isStaffSession(session: any): boolean {
  return session?.data?.role?.canAccessDashboard === true
}

export function roleLabel(session: any): string {
  return session?.data?.role?.name || (isStaffSession(session) ? 'Staff' : 'Guest')
}

/** What the consent screen says the app can do, before scopes narrow it. */
export function capabilityLines(session: any, canWrite: boolean): string[] {
  if (isStaffSession(session)) {
    return canWrite
      ? ['See and change everything your role allows in the dashboard: menu, orders, tables, kitchen and more', 'Nothing your role cannot already do']
      : ['See everything your role allows in the dashboard', 'No changes']
  }
  return canWrite
    ? ['Browse the menu and prices', 'Manage your cart and start checkout', 'See your own orders and addresses', 'Never change the restaurant itself']
    : ['Browse the menu and prices', 'See your cart, orders and addresses', 'No changes']
}
