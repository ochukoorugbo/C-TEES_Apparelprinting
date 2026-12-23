/** The shop's public contact details, shared by the home and Contact pages and the emails. */
export const site = {
  name: 'C-TEES',
  phone: '+234 800 000 0000',
  email: 'hello@c-tees.ng',
  whatsapp: 'https://wa.me/2348000000000',
  studio: 'Delta, Nigeria',
  hours: 'Mon–Fri, 9:00–17:00',
  /** Full profile addresses. A link only shows on the site once its address is filled in. */
  instagram: '',
  facebook: '',
}

/** The phone number as a link that starts a call. */
export const phoneLink = `tel:${site.phone.replace(/\s/g, '')}`
