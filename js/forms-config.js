/*
 * Afstor enquiry forms: Web3Forms routing.
 *
 * This is the ONLY place the Web3Forms access keys live. To change where a stakeholder's
 * enquiries go, change the key here (or the inbox linked to that key in the Web3Forms
 * dashboard), then bump "forms-config.js?v=" in src/partials/head.html and rebuild.
 *
 * Web3Forms access keys are public by design: a key can only deliver to the inbox it was
 * created for, so it is safe in front-end code. Never put any other secret in this file.
 */
window.AFSTOR_FORMS = Object.freeze({
  endpoint: 'https://api.web3forms.com/submit',
  fromName: 'Afstor Website',

  /* hCaptcha through Web3Forms' free built-in integration. It only blocks bots once
     "hCaptcha" is switched on under each form's Spam settings in the Web3Forms dashboard. */
  hcaptcha: Object.freeze({
    enabled: true,
    siteKey: '50b2fe65-b00b-4b9e-ad62-3ba471098be2' // Web3Forms' shared free-plan site key
  }),

  /* Used whenever a form's stakeholder type is missing or not recognised. */
  fallback: 'household',

  stakeholders: Object.freeze({
    household: Object.freeze({
      label: 'Household',
      accessKey: '9f4669b7-f395-4449-9ddb-104116abaa18',
      thanks: 'Our sales team will call you within 1 working day to arrange a demonstration, delivery and installation.'
    }),
    distributor_partner: Object.freeze({
      label: 'Distributors & Partners',
      accessKey: 'b68c947d-f5ac-4b21-a09e-b27ab67b742e',
      thanks: 'Our partnerships team will contact you within 2 working days.'
    }),
    school_institution: Object.freeze({
      label: 'Schools & Institutions',
      accessKey: '5392d887-8eba-4d06-a035-1015a2769426',
      thanks: 'Our institutional team will contact you within 2 working days to plan a site visit and quote.'
    }),
    development_org: Object.freeze({
      label: 'Development Organizations',
      accessKey: '417d998c-a7ac-4dd8-b55c-208dc61b572f',
      thanks: 'Our partnerships team will contact you within 2 working days.'
    }),
    investor_government: Object.freeze({
      label: 'Investors & Government',
      accessKey: '50909570-feb9-4e70-b2b7-eccecddd3770',
      thanks: 'Our leadership team will respond within 2 working days.'
    })
  }),

  /* Contact page "I am a…" options -> stakeholder type. Options not listed use the fallback. */
  contactOptions: Object.freeze({
    household: 'household',
    support: 'household',
    distributor: 'distributor_partner',
    institution: 'school_institution',
    development: 'development_org',
    investor: 'investor_government',
    general: 'household'
  })
});
