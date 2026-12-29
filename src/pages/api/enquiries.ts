import type { APIRoute } from "astro";
import { apiError, apiSuccess } from "emdash/api/route-utils";
import { withEmDashRuntime } from "emdash/middleware";
import { sql } from "kysely";
import type { Kysely } from "kysely";

export const prerender = false;

interface EnquiryPayload {
	name?: unknown;
	phone?: unknown;
	email?: unknown;
	department?: unknown;
	doctor?: unknown;
	preferredDate?: unknown;
	message?: unknown;
	source?: unknown;
}

function cleanText(val: unknown, max = 200): string {
	return typeof val === "string" ? val.trim().slice(0, max) : "";
}

export const POST: APIRoute = async ({ request }) => {
	const body = (await request.json().catch(() => null)) as EnquiryPayload | null;
	if (!body) {
		return apiError("INVALID_BODY", "Invalid request payload", 400);
	}

	const title = cleanText(body.name, 120);
	const phone = cleanText(body.phone, 25);
	const email = cleanText(body.email, 160);
	const department = cleanText(body.department, 120);
	const doctor = cleanText(body.doctor, 120);
	const preferredDate = cleanText(body.preferredDate, 40);
	const message = cleanText(body.message, 1500);
	const source = body.source === "WhatsApp" ? "WhatsApp" : "Website Form";

	if (title.length < 2) {
		return apiError("VALIDATION_ERROR", "Please enter the patient's full name.", 400);
	}
	if (phone.length < 7 || !/^[0-9+\-\s()]{7,25}$/.test(phone)) {
		return apiError("VALIDATION_ERROR", "Please enter a valid phone number.", 400);
	}
	if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
		return apiError("VALIDATION_ERROR", "Please enter a valid email address.", 400);
	}

	const id = crypto.randomUUID();
	const slug = `enq-${Date.now()}-${id.slice(0, 8)}`;
	const now = new Date().toISOString();

	try {
		await withEmDashRuntime(async (runtime) => {
			const db = runtime.db as Kysely<unknown>;
			await sql`
				INSERT INTO ec_appointment_enquiries (
					id, slug, status, title, phone, email, department,
					doctor_preference, preferred_date, message, source,
					enquiry_status, submitted_at, created_at, updated_at, published_at, version
				) VALUES (
					${id}, ${slug}, ${"published"}, ${title}, ${phone}, ${email || null}, ${department || null},
					${doctor || null}, ${preferredDate || null}, ${message || null}, ${source},
					${"New"}, ${now}, ${now}, ${now}, ${now}, ${1}
				)
			`.execute(db);
		});

		return apiSuccess({
			id,
			message: "Thank you. Your appointment enquiry has been received by AAN Polyclinic.",
		});
	} catch (error) {
		console.error("[enquiries] failed to save enquiry:", error);
		return apiError("ENQUIRY_SAVE_FAILED", "Could not submit your enquiry. Please call or message us on WhatsApp.", 500);
	}
};
