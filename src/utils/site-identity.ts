/** Resolved media reference from getSiteSettings() */
export interface MediaReference {
	mediaId: string;
	alt?: string;
	url?: string;
}

export interface StarterSiteIdentitySettings {
	title?: string;
	tagline?: string;
	logo?: MediaReference;
	favicon?: MediaReference;
}

export const DEFAULT_SITE_TITLE = "AAN Polyclinic";
export const DEFAULT_SITE_TAGLINE = "Hands that help you heal";

export const CLINIC_INFO = {
	name: "AAN Polyclinic",
	tagline: "Hands that help you heal",
	phoneDisplay: "+91 98765 43210",
	phoneHref: "tel:+919876543210",
	whatsappNumber: "919876543210",
	email: "care@aanpolyclinic.com",
	address: "AAN Polyclinic Medical Centre, Main Road, Health District",
	hoursWeekday: "Mon – Sat: 8:00 AM – 9:00 PM",
	hoursSunday: "Sun: 9:30 AM – 1:30 PM (Urgent OPD)",
} as const;

export function buildWhatsAppUrl(message?: string): string {
	const text =
		message ||
		"Hello AAN Polyclinic, I would like to book an appointment.";
	return `https://wa.me/${CLINIC_INFO.whatsappNumber}?text=${encodeURIComponent(text)}`;
}

export function resolveStarterSiteIdentity(settings?: StarterSiteIdentitySettings) {
	return {
		siteTitle:
			settings?.title && settings.title !== "My Site"
				? settings.title
				: DEFAULT_SITE_TITLE,
		siteTagline:
			settings?.tagline && settings.tagline !== "Built with EmDash"
				? settings.tagline
				: DEFAULT_SITE_TAGLINE,
		siteLogo: settings?.logo?.url ? settings.logo : null,
	};
}
