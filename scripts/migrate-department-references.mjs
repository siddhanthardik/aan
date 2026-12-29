/**
 * Production-safe migration script for EmDash 1.8.0:
 * Maps legacy seed/slug department references on doctors, diseases_treatments,
 * and services to actual ec_departments ULIDs and syncs _emdash_content_references.
 *
 * Usage:
 *   /opt/alt/alt-nodejs24/root/bin/node ./scripts/migrate-department-references.mjs \
 *     /home/u615518337/domains/dear-gold-goldfinch-67.hostingersite.com/emdash-data/data.db
 */
import { createDialect } from "../node_modules/emdash/dist/db/sqlite.mjs";
import { m as setReferenceSelection } from "../node_modules/emdash/dist/relations-ujsUqdSR.mjs";
import { n as SchemaRegistry } from "../node_modules/emdash/dist/registry-Dg5xaqhx.mjs";
import { t as bindReferenceField } from "../node_modules/emdash/dist/schema-Bo9WWJbt.mjs";
import { Kysely, sql } from "kysely";

const dbPath = process.argv[2];
if (!dbPath) {
	console.error("Usage: node ./scripts/migrate-department-references.mjs <absolute-path-to-data.db>");
	process.exit(1);
}

const db = new Kysely({ dialect: createDialect({ url: `file:${dbPath}` }) });

const SEED_ID_TO_SLUG = {
	"dept-general-medicine": "general-medicine",
	"dept-pediatrics": "pediatrics",
	"dept-gynecology": "gynecology-obstetrics",
	"dept-cardiology": "cardiology",
	"dept-orthopedics": "orthopedics",
	"dept-diagnostics": "diagnostics-pathology",
	"dept-dermatology": "dermatology-aesthetic-care",
	"dept-dental": "dental-care",
};

try {
	const registry = new SchemaRegistry(db);
	const deptLabelField = await registry.getField("doctors", "department_name");
	if (deptLabelField) {
		await registry.deleteField("doctors", "department_name");
		console.log('OK schema: removed redundant field "doctors.department_name"');
	}

	for (const coll of ["doctors", "diseases_treatments", "services"]) {
		const field = await registry.getField(coll, "department");
		if (field && field.type === "reference" && !field.validation?.relation) {
			await bindReferenceField(
				db,
				coll,
				field,
				{
					label: field.label,
					type: "reference",
					validation: { targetCollection: "departments" },
				},
				"departments",
			);
			console.log(`OK schema: bound "${coll}.department" -> "departments"`);
		}
	}

	const deptRows = await db
		.selectFrom("ec_departments")
		.select(["id", "slug", "title"])
		.execute();

	const bySlug = new Map(deptRows.map((d) => [d.slug, d.id]));
	const byTitle = new Map(deptRows.map((d) => [d.title.toLowerCase(), d.id]));
	const validIds = new Set(deptRows.map((d) => d.id));

	for (const coll of ["doctors", "diseases_treatments", "services"]) {
		const table = `ec_${coll}`;
		const rows = await sql`SELECT id, title, department FROM ${sql.table(table)}`.execute(db);
		for (const row of rows.rows) {
			const raw = typeof row.department === "string" ? row.department.trim() : "";
			let targetId = validIds.has(raw) ? raw : null;
			if (!targetId && SEED_ID_TO_SLUG[raw]) {
				targetId = bySlug.get(SEED_ID_TO_SLUG[raw]) ?? null;
			}
			if (!targetId && raw) {
				targetId = bySlug.get(raw) ?? byTitle.get(raw.toLowerCase()) ?? null;
			}
			if (!targetId) {
				console.warn(`SKIP ${coll} ${row.id} (${row.title}): unmapped department="${raw}"`);
				continue;
			}
			await sql`UPDATE ${sql.table(table)} SET department = ${targetId} WHERE id = ${row.id}`.execute(db);
			const res = await setReferenceSelection(db, coll, row.id, "department", [targetId]);
			if (!res.success) {
				throw new Error(`setReferenceSelection failed for ${coll}/${row.id}: ${JSON.stringify(res)}`);
			}
			console.log(`OK ${coll}: "${row.title}" (${row.id}) -> ${targetId}`);
		}
	}

	const doctorsColl = await registry.getCollection("doctors");
	const doctorsDeptField = await registry.getField("doctors", "department");
	if (doctorsColl && doctorsDeptField && !doctorsDeptField.required) {
		const missingCount = await sql`
			SELECT count(*) AS c
			FROM ec_doctors d
			WHERE d.status != 'trashed'
			  AND NOT EXISTS (
				SELECT 1
				FROM _emdash_content_references r
				JOIN _emdash_relations rel ON rel.id = r.relation_id
				WHERE rel.parent_collection = 'doctors'
				  AND r.parent_group = d.translation_group
			  )
		`.execute(db);
		const missing = Number(missingCount.rows[0]?.c ?? 0);
		if (missing > 0) {
			throw new Error(`Cannot mark doctors.department required: ${missing} doctor(s) have no department reference.`);
		}
		await sql`
			UPDATE _emdash_fields
			SET required = 1
			WHERE collection_id = ${doctorsColl.id} AND slug = 'department'
		`.execute(db);
		console.log('OK schema: marked "doctors.department" as required');
	}
} finally {
	await db.destroy();
}
