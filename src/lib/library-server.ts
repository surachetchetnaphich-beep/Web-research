import { prisma } from "@/lib/prisma";
import { normalizeLibraryCategory } from "@/lib/library-utils";
import type {
  DegreeLevel,
  ResearchLibraryItemDto,
  UserRole,
} from "@/types/thesis";

const OWNER_SELECT = {
  id: true,
  name: true,
  role: true,
  degreeLevel: true,
  studentCode: true,
  avatarUrl: true,
} as const;

type RawLibraryRow = {
  id: string;
  ownerId: string;
  title: string;
  url: string;
  authorsYear: string;
  category: string;
  tags: string;
  summary: string;
  isShared: boolean;
  shareToMaster: boolean;
  shareToDoctoral: boolean;
  sharedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  owner: {
    id: string;
    name: string;
    role: string;
    degreeLevel: string;
    studentCode: string | null;
    avatarUrl: string | null;
  };
};

export function mapLibraryRowToDto(row: RawLibraryRow): ResearchLibraryItemDto {
  return {
    id: row.id,
    ownerId: row.ownerId,
    title: row.title,
    url: row.url,
    authorsYear: row.authorsYear,
    category: normalizeLibraryCategory(row.category),
    tags: row.tags,
    summary: row.summary,
    isShared: row.isShared,
    shareToMaster: row.shareToMaster,
    shareToDoctoral: row.shareToDoctoral,
    sharedAt: row.sharedAt ? row.sharedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    owner: {
      id: row.owner.id,
      name: row.owner.name,
      role: row.owner.role as UserRole,
      degreeLevel: (row.owner.degreeLevel === "DOCTORAL"
        ? "DOCTORAL"
        : "MASTER") as DegreeLevel,
      studentCode: row.owner.studentCode,
      avatarUrl: row.owner.avatarUrl ?? null,
    },
  };
}

export async function fetchUserLibraryData(params: {
  userId: string;
  role: UserRole;
  degreeLevel: DegreeLevel;
  sharedLimit?: number;
}): Promise<{
  myItems: ResearchLibraryItemDto[];
  sharedItems: ResearchLibraryItemDto[];
}> {
  const sharedWhere =
    params.role === "STUDENT"
      ? params.degreeLevel === "DOCTORAL"
        ? { isShared: true, shareToDoctoral: true }
        : { isShared: true, shareToMaster: true }
      : {
          isShared: true,
          OR: [{ shareToMaster: true }, { shareToDoctoral: true }],
        };

  const [myRows, sharedRows] = await Promise.all([
    prisma.researchLibraryItem.findMany({
      where: { ownerId: params.userId },
      include: { owner: { select: OWNER_SELECT } },
      orderBy: [{ createdAt: "desc" }],
      take: 200,
    }),
    prisma.researchLibraryItem.findMany({
      where: sharedWhere,
      include: { owner: { select: OWNER_SELECT } },
      orderBy: [{ sharedAt: "desc" }, { updatedAt: "desc" }],
      take: params.sharedLimit ?? 200,
    }),
  ]);

  return {
    myItems: myRows.map(mapLibraryRowToDto),
    sharedItems: sharedRows.map(mapLibraryRowToDto),
  };
}

export async function fetchSharedLibraryForDashboard(params: {
  role: UserRole;
  degreeLevel: DegreeLevel;
  take?: number;
}): Promise<ResearchLibraryItemDto[]> {
  const sharedWhere =
    params.role === "STUDENT"
      ? params.degreeLevel === "DOCTORAL"
        ? { isShared: true, shareToDoctoral: true }
        : { isShared: true, shareToMaster: true }
      : {
          isShared: true,
          OR: [{ shareToMaster: true }, { shareToDoctoral: true }],
        };

  const rows = await prisma.researchLibraryItem.findMany({
    where: sharedWhere,
    include: { owner: { select: OWNER_SELECT } },
    orderBy: [{ sharedAt: "desc" }, { updatedAt: "desc" }],
    take: params.take ?? 12,
  });

  return rows.map(mapLibraryRowToDto);
}
