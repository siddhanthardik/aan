import { getEmDashReferences } from "emdash";

interface DepartmentEntry {
	id: string;
	data: {
		id: string;
		title: string;
	};
}

interface DoctorEntry {
	id: string;
	data: {
		id: string;
		department?: string;
	};
}

/**
 * Resolve each doctor's department title via EmDash's bound reference API,
 * falling back to legacy department column values if no edge is present.
 */
export async function resolveDoctorDepartmentTitles(
	doctors: DoctorEntry[],
	departments: DepartmentEntry[],
): Promise<Map<string, string>> {
	const deptById = new Map(departments.map((d) => [d.data.id, d.data.title]));
	const deptBySlug = new Map(departments.map((d) => [d.id, d.data.title]));

	const pairs = await Promise.all(
		doctors.map(async (doc): Promise<[string, string]> => {
			try {
				const refRes = await getEmDashReferences("doctors", doc.data.id, "department", { limit: 1 });
				const refTitle = refRes.entries[0]?.data?.title;
				if (typeof refTitle === "string" && refTitle.trim()) {
					return [doc.id, refTitle];
				}
			} catch {
				// Fall back to column lookup if reference resolution fails.
			}
			const raw = doc.data.department;
			const fallback = typeof raw === "string" ? (deptById.get(raw) ?? deptBySlug.get(raw) ?? "") : "";
			return [doc.id, fallback];
		}),
	);

	return new Map(pairs);
}
