import type { Customer, FollowUp, ID, Interaction, InteractionChannel, Lead, LeadStatus } from '@/db/types';
import { getActiveWorkspaceId } from '@/sync/workspace-scope';
import { LEAD_STATUS } from '@/domain/labels';
import { todayISO } from '@/lib/dates';
import { UserError } from '@/lib/errors';
import { isValidEmail } from '@/lib/text';
import { assert, db, logActivity, newId, now, optAmount, optDate, optText, optTime, requireDate, requireRef, requireText } from './base';
import { executeLocalCommandForEnabledWorkspace } from '@/sync/commands';

// ------------------------------------------------------------------ customers

export interface CustomerInput {
  fullName: string;
  mobile?: string;
  phone2?: string;
  businessName?: string;
  city?: string;
  instagram?: string;
  whatsapp?: string;
  email?: string;
  typeId?: ID | null;
  sourceChannelId?: ID | null;
  campaignId?: ID | null;
  notes?: string;
  lastContactDate?: string | null;
  /** convenience: schedules a follow-up on this date */
  nextFollowUpDate?: string | null;
  /** Explicit opt-in; omitted/null keeps this customer local-only. */
  workspaceId?: string | null;
}

async function validateCustomer(input: CustomerInput) {
  const d = db();
  const email = optText(input.email, 200);
  assert(!email || isValidEmail(email), 'ایمیل واردشده معتبر نیست.');
  const typeId = input.typeId ? input.typeId : null;
  if (typeId) {
    const c = await d.categories.get(typeId);
    assert(c && c.kind === 'customerType', 'نوع مشتری نامعتبر است.');
  }
  const sourceChannelId = input.sourceChannelId ? input.sourceChannelId : null;
  if (sourceChannelId) assert(await d.advertising_channels.get(sourceChannelId), 'منبع انتخاب‌شده وجود ندارد.');
  await assertWorkspaceReference(d.categories, typeId, input.workspaceId ?? null, 'نوع مشتری');
  await assertWorkspaceReference(d.advertising_channels, sourceChannelId, input.workspaceId ?? null, 'کانال مشتری');
  const campaignId = await requireRef(d.advertising_campaigns, input.campaignId, 'کمپین');
  await assertWorkspaceReference(d.advertising_campaigns, campaignId, input.workspaceId ?? null, 'کمپین مشتری');
  return {
    fullName: requireText(input.fullName, 'نام مشتری', 200),
    mobile: optText(input.mobile, 50),
    phone2: optText(input.phone2, 50),
    businessName: optText(input.businessName, 200),
    city: optText(input.city, 100),
    instagram: optText(input.instagram, 100),
    whatsapp: optText(input.whatsapp, 50),
    email,
    typeId,
    sourceChannelId,
    campaignId,
    notes: optText(input.notes),
    lastContactDate: optDate(input.lastContactDate, 'تاریخ آخرین تماس'),
  };
}

async function assertWorkspaceReference(table: { get: (id: ID) => Promise<{ workspaceId?: string | null } | undefined> }, id: ID | null | undefined, workspaceId: string | null, label: string) {
  if (!id) return;
  const row = await table.get(id);
  assert(row && (row.workspaceId ?? null) === workspaceId, `${label} باید متعلق به همان Workspace باشد.`);
}

const CUSTOMER_TABLES = () => {
  const d = db();
  return [d.customers, d.leads, d.categories, d.advertising_channels, d.advertising_campaigns, d.follow_ups, d.activity_log];
};

async function findDuplicateCustomer(mobile: string, exceptId?: ID) {
  if (!mobile) return null;
  const same = await db().customers.where('mobile').equals(mobile).toArray();
  return same.find((c) => c.id !== exceptId && !c.deletedAt) ?? null;
}

export async function createCustomer(input: CustomerInput, opts: { allowDuplicate?: boolean } = {}): Promise<Customer> {
  const d = db(); const id = newId(); const workspaceId = input.workspaceId === undefined ? getActiveWorkspaceId() : (input.workspaceId?.trim() || null);
  return executeLocalCommandForEnabledWorkspace({ database: d, tables: CUSTOMER_TABLES(), workspaceId, command: 'customer.create', entityType: 'customer', entityId: id, payload: {}, baseRevisions: { customer: 0 }, payloadFromResult: (customer) => ({ customer }), mutate: async () => {
    const data = await validateCustomer({ ...input, workspaceId });
    if (!opts.allowDuplicate) { const dup = await findDuplicateCustomer(data.mobile); if (dup) throw new UserError(`مشتری دیگری با همین شماره موبایل ثبت شده است: ${dup.fullName}`); }
    const ts = now(); const c: Customer = { id, ...data, leadId: null, workspaceId, serverRevision: 0, archivedAt: null, createdAt: ts, updatedAt: ts, deletedAt: null };
    await d.customers.add(c);
    await logActivity({ entityType: 'customer', entityId: c.id, action: 'created', message: 'مشتری ثبت شد', customerId: c.id });
    const next = optDate(input.nextFollowUpDate, 'تاریخ پیگیری'); if (next) await insertFollowUp({ customerId: c.id, dueDate: next, reason: 'پیگیری مشتری' });
    return c;
  } });
}

export async function updateCustomer(id: ID, input: CustomerInput): Promise<void> {
  const d = db(); const before = await d.customers.get(id); assert(before && !before.deletedAt, 'مشتری پیدا نشد.');
  const workspaceId = before.workspaceId ?? null; if (input.workspaceId !== undefined) assert((input.workspaceId ?? null) === workspaceId, 'تغییر Workspace مشتری مجاز نیست.');
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: CUSTOMER_TABLES(), workspaceId, command: 'customer.update', entityType: 'customer', entityId: id, payload: {}, baseRevisions: { customer: before.serverRevision ?? 0 }, payloadFromResult: (customer) => ({ customer }), mutate: async () => {
    const existing = await d.customers.get(id); assert(existing && !existing.deletedAt, 'مشتری پیدا نشد.');
    const data = await validateCustomer({ ...input, workspaceId }); const dup = await findDuplicateCustomer(data.mobile, id); if (dup) throw new UserError(`مشتری دیگری با همین شماره موبایل ثبت شده است: ${dup.fullName}`);
    const updated: Customer = { ...existing, ...data, updatedAt: now() }; await d.customers.put(updated);
    await logActivity({ entityType: 'customer', entityId: id, action: 'updated', message: 'اطلاعات مشتری ویرایش شد', customerId: id });
    const next = optDate(input.nextFollowUpDate, 'تاریخ پیگیری'); if (next) { const active = (await d.follow_ups.where('customerId').equals(id).toArray()).filter((f) => !f.deletedAt && (f.status === 'pending' || f.status === 'snoozed')); if (!active.some((f) => f.dueDate === next)) await insertFollowUp({ customerId: id, dueDate: next, reason: 'پیگیری مشتری' }); }
    return updated;
  } });
}

export async function setCustomerArchived(id: ID, archived: boolean) {
  const d = db(); const before = await d.customers.get(id); assert(before && !before.deletedAt, 'مشتری پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.customers, d.activity_log], workspaceId, command: 'customer.update', entityType: 'customer', entityId: id, payload: {}, baseRevisions: { customer: before.serverRevision ?? 0 }, payloadFromResult: (customer) => ({ customer }), mutate: async () => {
    const customer = await d.customers.get(id); assert(customer && !customer.deletedAt, 'مشتری پیدا نشد.');
    const updated: Customer = { ...customer, archivedAt: archived ? now() : null, updatedAt: now() }; await d.customers.put(updated);
    await logActivity({ entityType: 'customer', entityId: id, action: archived ? 'archived' : 'restored', message: archived ? 'مشتری بایگانی شد' : 'مشتری از بایگانی خارج شد', customerId: id }); return updated;
  } });
}

// ------------------------------------------------------------------ interactions

export async function logInteraction(input: {
  customerId?: ID | null;
  leadId?: ID | null;
  date: string;
  channel: InteractionChannel;
  summary: string;
}): Promise<Interaction> {
  const d = db();
  const customer = input.customerId ? await d.customers.get(input.customerId) : undefined;
  const lead = input.leadId ? await d.leads.get(input.leadId) : undefined;
  const workspaceId = customer?.workspaceId ?? lead?.workspaceId ?? null;
  if (customer && (customer.workspaceId ?? null) !== workspaceId) throw new UserError('مشتری ارتباط در Workspace دیگری قرار دارد.');
  if (lead && (lead.workspaceId ?? null) !== workspaceId) throw new UserError('سرنخ ارتباط در Workspace دیگری قرار دارد.');
  const id = newId();
  return executeLocalCommandForEnabledWorkspace({
    database: d, tables: [d.interactions, d.customers, d.leads, d.activity_log],
    workspaceId, command: 'interaction.create', entityType: 'interaction', entityId: id,
    payload: {}, baseRevisions: { interaction: 0 },
    payloadFromResult: (interaction) => ({ interaction }),
    mutate: async () => {
      const customerId = await requireRef(d.customers, input.customerId, 'مشتری');
      const leadId = await requireRef(d.leads, input.leadId, 'سرنخ');
      assert(customerId || leadId, 'مشتری یا سرنخ مشخص نشده است.');
      const date = requireDate(input.date);
      const summary = requireText(input.summary, 'خلاصه ارتباط', 2000);
      const ts = now();
      const it: Interaction = { id, customerId, leadId, date, channel: input.channel, summary, workspaceId, serverRevision: 0, createdAt: ts, updatedAt: ts, deletedAt: null };
      await d.interactions.add(it);
      if (it.customerId) {
        const c = await d.customers.get(it.customerId);
        if (c && (!c.lastContactDate || c.lastContactDate < date)) {
          await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.customers], workspaceId: c.workspaceId ?? null, command: 'customer.update', entityType: 'customer', entityId: c.id, payload: {}, baseRevisions: { customer: c.serverRevision ?? 0 }, payloadFromResult: (customerRow) => ({ customer: customerRow }), mutate: async () => { const current = await d.customers.get(c.id); assert(current, 'مشتری پیدا نشد.'); const updated: Customer = { ...current, lastContactDate: date, updatedAt: now() }; await d.customers.put(updated); return updated; } });
        }
      }
      if (it.leadId) {
        const l = await d.leads.get(it.leadId);
        if (l) {
          const patch: Partial<Lead> = {};
          if (!l.lastContactDate || l.lastContactDate < date) patch.lastContactDate = date;
          if (l.status === 'new') patch.status = 'contacted';
          if (Object.keys(patch).length) await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.leads], workspaceId: l.workspaceId ?? null, command: 'lead.update', entityType: 'lead', entityId: l.id, payload: {}, baseRevisions: { lead: l.serverRevision ?? 0 }, payloadFromResult: (leadRow) => ({ lead: leadRow }), mutate: async () => { const current = await d.leads.get(l.id); assert(current, 'سرنخ پیدا نشد.'); const updated: Lead = { ...current, ...patch, updatedAt: now() }; await d.leads.put(updated); return updated; } });
        }
      }
      await logActivity({ entityType: 'interaction', entityId: it.id, action: 'contact', message: `ارتباط ثبت شد: ${summary.slice(0, 80)}`, customerId: it.customerId, leadId: it.leadId });
      return it;
    },
  });
}

export async function deleteInteraction(id: ID) {
  const d = db(); const before = await d.interactions.get(id); assert(before && !before.deletedAt, 'سابقه ارتباط پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.interactions], workspaceId, command: 'interaction.update', entityType: 'interaction', entityId: id, payload: {}, baseRevisions: { interaction: before.serverRevision ?? 0 }, payloadFromResult: (interaction) => ({ interaction }), mutate: async () => { const current = await d.interactions.get(id); assert(current && !current.deletedAt, 'سابقه ارتباط پیدا نشد.'); const updated: Interaction = { ...current, deletedAt: now(), updatedAt: now() }; await d.interactions.put(updated); return updated; } });
}

// ------------------------------------------------------------------ leads

export interface LeadInput {
  name: string;
  phone?: string;
  business?: string;
  requestedService?: string;
  estimatedValue?: number | null;
  sourceChannelId?: ID | null;
  campaignId?: ID | null;
  initialContactDate?: string;
  status?: LeadStatus;
  notes?: string;
  nextFollowUpDate?: string | null;
  /** Explicit opt-in; omitted/null keeps this lead local-only. */
  workspaceId?: string | null;
}

const LEAD_TABLES = () => {
  const d = db();
  return [d.leads, d.customers, d.advertising_channels, d.advertising_campaigns, d.follow_ups, d.interactions, d.activity_log, d.categories];
};

async function validateLead(input: LeadInput) {
  const d = db();
  const status = input.status ?? 'new';
  assert(status in LEAD_STATUS, 'وضعیت سرنخ نامعتبر است.');
  if (input.sourceChannelId) assert(await d.advertising_channels.get(input.sourceChannelId), 'منبع انتخاب‌شده وجود ندارد.');
  await assertWorkspaceReference(d.advertising_channels, input.sourceChannelId, input.workspaceId ?? null, 'کانال سرنخ');
  const campaignId = await requireRef(d.advertising_campaigns, input.campaignId, 'کمپین');
  await assertWorkspaceReference(d.advertising_campaigns, campaignId, input.workspaceId ?? null, 'کمپین سرنخ');
  return {
    name: requireText(input.name, 'نام', 200),
    phone: optText(input.phone, 50),
    business: optText(input.business, 200),
    requestedService: optText(input.requestedService, 300),
    estimatedValue: optAmount(input.estimatedValue, 'ارزش تخمینی'),
    sourceChannelId: input.sourceChannelId || null,
    campaignId,
    initialContactDate: input.initialContactDate ? requireDate(input.initialContactDate, 'تاریخ اولین تماس') : todayISO(),
    status,
    notes: optText(input.notes),
  };
}

const CLOSED_FOR_FOLLOWUP: LeadStatus[] = ['won', 'lost', 'no_followup'];

async function cancelLeadFollowUps(leadId: ID) {
  const d = db();
  const lead = await d.leads.get(leadId);
  const workspaceId = lead?.workspaceId ?? null;
  const list = await d.follow_ups.where('leadId').equals(leadId).toArray();
  for (const f of list) {
    if (f.deletedAt || !(f.status === 'pending' || f.status === 'snoozed')) continue;
    await executeLocalCommandForEnabledWorkspace({
      database: d, tables: [d.follow_ups], workspaceId: f.workspaceId ?? workspaceId,
      command: 'follow_up.update', entityType: 'follow_up', entityId: f.id,
      payload: {}, baseRevisions: { follow_up: f.serverRevision ?? 0 },
      payloadFromResult: (followUp) => ({ follow_up: followUp }),
      mutate: async () => {
        const current = await d.follow_ups.get(f.id);
        assert(current && !current.deletedAt, 'پیگیری پیدا نشد.');
        const updated: FollowUp = { ...current, status: 'cancelled', updatedAt: now() };
        await d.follow_ups.put(updated);
        return updated;
      },
    });
  }
}

export async function createLead(input: LeadInput): Promise<Lead> {
  const d = db(); const id = newId(); const workspaceId = input.workspaceId === undefined ? getActiveWorkspaceId() : (input.workspaceId?.trim() || null);
  return executeLocalCommandForEnabledWorkspace({ database: d, tables: LEAD_TABLES(), workspaceId, command: 'lead.create', entityType: 'lead', entityId: id, payload: {}, baseRevisions: { lead: 0 }, payloadFromResult: (lead) => ({ lead }), mutate: async () => {
    const data = await validateLead({ ...input, workspaceId }); const ts = now();
    const lead: Lead = { id, ...data, convertedCustomerId: null, convertedAt: null, lastContactDate: data.initialContactDate, workspaceId, serverRevision: 0, createdAt: ts, updatedAt: ts, deletedAt: null };
    await d.leads.add(lead); await logActivity({ entityType: 'lead', entityId: lead.id, action: 'created', message: 'سرنخ جدید ثبت شد', leadId: lead.id });
    const next = optDate(input.nextFollowUpDate, 'تاریخ پیگیری'); if (next && !CLOSED_FOR_FOLLOWUP.includes(lead.status)) await insertFollowUp({ leadId: lead.id, dueDate: next, reason: 'پیگیری سرنخ' }); return lead;
  } });
}

export async function updateLead(id: ID, input: LeadInput): Promise<void> {
  const d = db(); const before = await d.leads.get(id); assert(before && !before.deletedAt, 'سرنخ پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  if (input.workspaceId !== undefined) assert((input.workspaceId ?? null) === workspaceId, 'تغییر Workspace سرنخ مجاز نیست.');
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: LEAD_TABLES(), workspaceId, command: 'lead.update', entityType: 'lead', entityId: id, payload: {}, baseRevisions: { lead: before.serverRevision ?? 0 }, payloadFromResult: (lead) => ({ lead }), mutate: async () => {
    const existing = await d.leads.get(id); assert(existing && !existing.deletedAt, 'سرنخ پیدا نشد.'); const data = await validateLead({ ...input, workspaceId });
    const updated: Lead = { ...existing, ...data, updatedAt: now() }; await d.leads.put(updated); if (existing.status !== data.status) await afterLeadStatusChange(id, existing.status, data.status);
    const next = optDate(input.nextFollowUpDate, 'تاریخ پیگیری'); if (next && !CLOSED_FOR_FOLLOWUP.includes(data.status)) { const active = (await d.follow_ups.where('leadId').equals(id).toArray()).filter((f) => !f.deletedAt && (f.status === 'pending' || f.status === 'snoozed')); if (!active.some((f) => f.dueDate === next)) await insertFollowUp({ leadId: id, dueDate: next, reason: 'پیگیری سرنخ' }); } return updated;
  } });
}

async function afterLeadStatusChange(id: ID, from: LeadStatus, to: LeadStatus) {
  // "no follow-up needed" / lost / won: stop generating follow-ups
  if (CLOSED_FOR_FOLLOWUP.includes(to)) await cancelLeadFollowUps(id);
  await logActivity({
    entityType: 'lead',
    entityId: id,
    action: 'status',
    message: `وضعیت سرنخ از «${LEAD_STATUS[from].label}» به «${LEAD_STATUS[to].label}» تغییر کرد`,
    leadId: id,
  });
}

export async function setLeadStatus(id: ID, status: LeadStatus) {
  const d = db(); const before = await d.leads.get(id); assert(before && !before.deletedAt, 'سرنخ پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: LEAD_TABLES(), workspaceId, command: 'lead.update', entityType: 'lead', entityId: id, payload: {}, baseRevisions: { lead: before.serverRevision ?? 0 }, payloadFromResult: (lead) => ({ lead }), mutate: async () => {
    const l = await d.leads.get(id); assert(l && !l.deletedAt, 'سرنخ پیدا نشد.'); if (l.status === status) return l;
    assert(!(l.convertedCustomerId && status !== 'won'), 'این سرنخ به مشتری تبدیل شده است؛ وضعیت آن قابل تغییر نیست.');
    const updated: Lead = { ...l, status, updatedAt: now() }; await d.leads.put(updated); await afterLeadStatusChange(id, l.status, status); return updated;
  } });
}

/**
 * Converts a lead into a customer without re-entering information.
 * Copies contact data, carries the source channel & campaign (for marketing attribution),
 * moves active follow-ups and communication history to the new customer, and records the conversion date.
 */
export async function convertLeadToCustomer(leadId: ID, overrides: Partial<CustomerInput> = {}): Promise<Customer> {
  const d = db();
  const before = await d.leads.get(leadId);
  assert(before && !before.deletedAt, 'سرنخ پیدا نشد.');
  assert(!before.convertedCustomerId, 'این سرنخ قبلاً به مشتری تبدیل شده است.');
  const workspaceId = before.workspaceId ?? null;
  let converted: Customer | undefined;
  await executeLocalCommandForEnabledWorkspace({
    database: d, tables: LEAD_TABLES(), workspaceId,
    command: 'lead.update', entityType: 'lead', entityId: leadId,
    payload: {}, baseRevisions: { lead: before.serverRevision ?? 0 },
    payloadFromResult: (lead) => ({ lead }),
    mutate: async () => {
      const lead = await d.leads.get(leadId);
      assert(lead && !lead.deletedAt && !lead.convertedCustomerId, 'سرنخ دیگر قابل تبدیل نیست.');
      assert((lead.workspaceId ?? null) === workspaceId, 'دامنه Workspace سرنخ تغییر کرده است.');
      const data = await validateCustomer({
        fullName: lead.name, mobile: lead.phone, whatsapp: lead.phone,
        businessName: lead.business, sourceChannelId: lead.sourceChannelId,
        campaignId: lead.campaignId,
        notes: [lead.requestedService && `خدمت درخواستی: ${lead.requestedService}`, lead.notes].filter(Boolean).join('\n'),
        lastContactDate: lead.lastContactDate, ...overrides, workspaceId,
      });
      const ts = now(); const customerId = newId();
      converted = await executeLocalCommandForEnabledWorkspace({
        database: d, tables: [d.customers, d.categories, d.advertising_channels, d.advertising_campaigns],
        workspaceId, command: 'customer.create', entityType: 'customer', entityId: customerId,
        payload: {}, baseRevisions: { customer: 0 },
        payloadFromResult: (customer) => ({ customer }),
        mutate: async () => {
          const customer: Customer = { id: customerId, ...data, leadId: lead.id, workspaceId, serverRevision: 0, archivedAt: null, createdAt: ts, updatedAt: ts, deletedAt: null };
          await d.customers.add(customer); return customer;
        },
      });
      const updatedLead: Lead = { ...lead, status: 'won', convertedCustomerId: customerId, convertedAt: ts, updatedAt: ts };
      await d.leads.put(updatedLead);
      for (const f of await d.follow_ups.where('leadId').equals(leadId).toArray()) {
        await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.follow_ups], workspaceId: f.workspaceId ?? workspaceId, command: 'follow_up.update', entityType: 'follow_up', entityId: f.id, payload: {}, baseRevisions: { follow_up: f.serverRevision ?? 0 }, payloadFromResult: (followUp) => ({ follow_up: followUp }), mutate: async () => { const current = await d.follow_ups.get(f.id); assert(current, 'پیگیری پیدا نشد.'); const updated: FollowUp = { ...current, customerId: customerId, updatedAt: now() }; await d.follow_ups.put(updated); return updated; } });
      }
      for (const interaction of await d.interactions.where('leadId').equals(leadId).toArray()) {
        await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.interactions], workspaceId: interaction.workspaceId ?? workspaceId, command: 'interaction.update', entityType: 'interaction', entityId: interaction.id, payload: {}, baseRevisions: { interaction: interaction.serverRevision ?? 0 }, payloadFromResult: (row) => ({ interaction: row }), mutate: async () => { const current = await d.interactions.get(interaction.id); assert(current, 'سابقه ارتباط پیدا نشد.'); const updated: Interaction = { ...current, customerId: customerId, updatedAt: now() }; await d.interactions.put(updated); return updated; } });
      }
      await logActivity({ entityType: 'lead', entityId: leadId, action: 'converted', message: 'سرنخ به مشتری تبدیل شد', leadId, customerId });
      await logActivity({ entityType: 'customer', entityId: customerId, action: 'created', message: `مشتری از سرنخ «${lead.name}» ایجاد شد`, customerId, leadId });
      return updatedLead;
    },
  });
  return converted!;
}

// ------------------------------------------------------------------ follow-ups

export interface FollowUpInput {
  customerId?: ID | null;
  leadId?: ID | null;
  dueDate: string;
  dueTime?: string | null;
  reason?: string;
  notes?: string;
  workspaceId?: string | null;
}

async function insertFollowUp(input: FollowUpInput): Promise<FollowUp> {
  const d = db();
  assert(input.customerId || input.leadId, 'مشتری یا سرنخ را انتخاب کنید.');
  if (input.leadId) {
    const lead = await d.leads.get(input.leadId);
    assert(lead && !lead.deletedAt, 'سرنخ پیدا نشد.');
    assert(
      !['no_followup', 'lost'].includes(lead.status) || !!lead.convertedCustomerId,
      'این سرنخ در وضعیت «نیاز به پیگیری ندارد» یا «از دست رفته» است و پیگیری برای آن ثبت نمی‌شود.',
    );
  }
  if (input.customerId) {
    const c = await d.customers.get(input.customerId);
    assert(c && !c.deletedAt, 'مشتری پیدا نشد.');
  }
  const customer = input.customerId ? await d.customers.get(input.customerId) : undefined;
  const lead = input.leadId ? await d.leads.get(input.leadId) : undefined;
  const workspaceId = input.workspaceId ?? customer?.workspaceId ?? lead?.workspaceId ?? getActiveWorkspaceId();
  if (customer && (customer.workspaceId ?? null) !== workspaceId) throw new UserError('مشتری پیگیری در Workspace دیگری قرار دارد.');
  if (lead && (lead.workspaceId ?? null) !== workspaceId) throw new UserError('سرنخ پیگیری در Workspace دیگری قرار دارد.');
  const id = newId();
  const ts = now();
  const f: FollowUp = {
    id,
    customerId: input.customerId ?? null,
    leadId: input.leadId ?? null,
    dueDate: requireDate(input.dueDate, 'تاریخ پیگیری'),
    dueTime: optTime(input.dueTime),
    reason: optText(input.reason, 300),
    notes: optText(input.notes, 2000),
    status: 'pending',
    completedAt: null,
    result: '', workspaceId, serverRevision: 0,
    createdAt: ts, updatedAt: ts, deletedAt: null,
  };
  return executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.follow_ups, d.leads, d.customers], workspaceId, command: 'follow_up.create', entityType: 'follow_up', entityId: id, payload: {}, baseRevisions: { follow_up: 0 }, payloadFromResult: (followUp) => ({ follow_up: followUp }), mutate: async () => { await d.follow_ups.add(f); return f; } });
}

export async function createFollowUp(input: FollowUpInput): Promise<FollowUp> {
  return insertFollowUp(input);
}

export async function updateFollowUp(id: ID, input: FollowUpInput) {
  const d = db(); const before = await d.follow_ups.get(id); assert(before && !before.deletedAt, 'پیگیری پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  if (input.workspaceId !== undefined) assert((input.workspaceId ?? null) === workspaceId, 'تغییر Workspace پیگیری مجاز نیست.');
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.follow_ups], workspaceId, command: 'follow_up.update', entityType: 'follow_up', entityId: id, payload: {}, baseRevisions: { follow_up: before.serverRevision ?? 0 }, payloadFromResult: (followUp) => ({ follow_up: followUp }), mutate: async () => {
    const current = await d.follow_ups.get(id); assert(current && !current.deletedAt, 'پیگیری پیدا نشد.');
    const updated: FollowUp = { ...current, dueDate: requireDate(input.dueDate, 'تاریخ پیگیری'), dueTime: optTime(input.dueTime), reason: optText(input.reason, 300), notes: optText(input.notes, 2000), updatedAt: now() };
    await d.follow_ups.put(updated); return updated;
  } });
}

/** Completes a follow-up, updates last-contact dates, and optionally schedules the next one. */
export async function completeFollowUp(id: ID, opts: { result?: string; nextDate?: string | null; nextReason?: string } = {}) {
  const d = db(); const before = await d.follow_ups.get(id); assert(before && !before.deletedAt, 'پیگیری پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.follow_ups, d.leads, d.customers, d.activity_log], workspaceId, command: 'follow_up.update', entityType: 'follow_up', entityId: id, payload: {}, baseRevisions: { follow_up: before.serverRevision ?? 0 }, payloadFromResult: (followUp) => ({ follow_up: followUp }), mutate: async () => {
    const f = await d.follow_ups.get(id); assert(f && !f.deletedAt, 'پیگیری پیدا نشد.');
    const customer = f.customerId ? await d.customers.get(f.customerId) : undefined; const lead = f.leadId ? await d.leads.get(f.leadId) : undefined;
    const hasActiveCustomer = !!customer && !customer.deletedAt; const hasActiveLead = !!lead && !lead.deletedAt;
    assert(hasActiveCustomer || hasActiveLead, 'مشتری یا سرنخ پیگیری پیدا نشد یا حذف شده است.');
    const today = todayISO(); const updated: FollowUp = { ...f, status: 'done', completedAt: now(), result: optText(opts.result, 2000), updatedAt: now() };
    await d.follow_ups.put(updated);
    if (hasActiveCustomer) await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.customers], workspaceId: customer!.workspaceId ?? null, command: 'customer.update', entityType: 'customer', entityId: customer!.id, payload: {}, baseRevisions: { customer: customer!.serverRevision ?? 0 }, payloadFromResult: (customerRow) => ({ customer: customerRow }), mutate: async () => { const current = await d.customers.get(customer!.id); assert(current, 'مشتری پیدا نشد.'); const updated: Customer = { ...current, lastContactDate: today, updatedAt: now() }; await d.customers.put(updated); return updated; } });
    if (hasActiveLead) { const patch: Partial<Lead> = { lastContactDate: today, updatedAt: now() }; if (lead!.status === 'new') patch.status = 'contacted'; await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.leads], workspaceId: lead!.workspaceId ?? null, command: 'lead.update', entityType: 'lead', entityId: lead!.id, payload: {}, baseRevisions: { lead: lead!.serverRevision ?? 0 }, payloadFromResult: (leadRow) => ({ lead: leadRow }), mutate: async () => { const current = await d.leads.get(lead!.id); assert(current, 'سرنخ پیدا نشد.'); const updated: Lead = { ...current, ...patch, updatedAt: now() }; await d.leads.put(updated); return updated; } }); }
    await logActivity({ entityType: 'follow_up', entityId: id, action: 'completed', message: `پیگیری انجام شد${opts.result ? `: ${opts.result.slice(0, 80)}` : ''}`, customerId: hasActiveCustomer ? f.customerId : null, leadId: hasActiveLead ? f.leadId : null });
    if (opts.nextDate) await insertFollowUp({ customerId: hasActiveCustomer ? f.customerId : null, leadId: hasActiveLead ? f.leadId : null, dueDate: opts.nextDate, reason: opts.nextReason ?? f.reason });
    return updated;
  } });
}

export async function snoozeFollowUp(id: ID, newDate: string) {
  const d = db(); const before = await d.follow_ups.get(id); assert(before && !before.deletedAt, 'پیگیری پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.follow_ups], workspaceId, command: 'follow_up.update', entityType: 'follow_up', entityId: id, payload: {}, baseRevisions: { follow_up: before.serverRevision ?? 0 }, payloadFromResult: (followUp) => ({ follow_up: followUp }), mutate: async () => { const f = await d.follow_ups.get(id); assert(f && !f.deletedAt, 'پیگیری پیدا نشد.'); const updated: FollowUp = { ...f, dueDate: requireDate(newDate, 'تاریخ جدید'), status: 'snoozed', updatedAt: now() }; await d.follow_ups.put(updated); return updated; } });
}

export async function cancelFollowUp(id: ID) {
  const d = db(); const before = await d.follow_ups.get(id); assert(before && !before.deletedAt, 'پیگیری پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.follow_ups], workspaceId, command: 'follow_up.update', entityType: 'follow_up', entityId: id, payload: {}, baseRevisions: { follow_up: before.serverRevision ?? 0 }, payloadFromResult: (followUp) => ({ follow_up: followUp }), mutate: async () => { const f = await d.follow_ups.get(id); assert(f && !f.deletedAt, 'پیگیری پیدا نشد.'); const updated: FollowUp = { ...f, status: 'cancelled', updatedAt: now() }; await d.follow_ups.put(updated); return updated; } });
}
