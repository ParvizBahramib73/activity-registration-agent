// Pure, read-only catalog adapter. Pass a server-resolved tenant, never model arguments.
const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const allowed = new Set(['activity','age','day','maxPriceMinor','level','availableOnly']);
const levels = ['beginner','intermediate','all'];
function fail() { throw new TypeError('Invalid search filters'); }
function validate(filters) {
  if (!filters || typeof filters !== 'object' || Array.isArray(filters) ||
      Object.keys(filters).some(k => !allowed.has(k))) fail();
  const {activity,age,day,maxPriceMinor,level,availableOnly} = filters;
  if (activity !== undefined && (typeof activity !== 'string' || !activity.trim() || activity.length > 80)) fail();
  if (age !== undefined && (!Number.isInteger(age) || age < 0 || age > 18)) fail();
  if (day !== undefined && !DAYS.includes(day)) fail();
  if (maxPriceMinor !== undefined && (!Number.isSafeInteger(maxPriceMinor) || maxPriceMinor < 0)) fail();
  if (level !== undefined && !levels.includes(level)) fail();
  if (availableOnly !== undefined && typeof availableOnly !== 'boolean') fail();
}
export class MockProgramService {
  #programs;
  constructor(catalog, trustedTenantId) {
    if (!catalog.clubs.some(c => c.id === trustedTenantId)) throw new TypeError('Unknown tenant');
    this.#programs = structuredClone(catalog.programs.filter(p => p.tenantId === trustedTenantId && p.active === true));
  }
  search(filters = {}) {
    validate(filters);
    const {activity,age,day,maxPriceMinor,level,availableOnly=true} = filters;
    return structuredClone(this.#programs.filter(p =>
      (activity === undefined || p.category.toLowerCase() === activity.trim().toLowerCase()) &&
      (age === undefined || (age >= p.minAge && age <= p.maxAge)) &&
      (day === undefined || p.schedule.day === day) &&
      (maxPriceMinor === undefined || p.price.amountMinor <= maxPriceMinor) &&
      (level === undefined || p.level === level || p.level === 'all') &&
      (!availableOnly || p.remainingSeats > 0)
    ).sort((a,b) => a.price.amountMinor-b.price.amountMinor || a.programId.localeCompare(b.programId)));
  }
  getDetails(programId) {
    if (typeof programId !== 'string' || programId.length > 80) throw new TypeError('Invalid program ID');
    return structuredClone(this.#programs.find(p => p.programId === programId) ?? null);
  }
}
