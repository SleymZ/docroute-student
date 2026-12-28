import { NextRequest, NextResponse } from "next/server";
import { shortPhotoAuthor } from "@/lib/photo-credit";
import { askWikimedia, isInCountry, isPhotoFile, REMEMBER, type WikidataClaim } from "@/lib/wikimedia";

export const runtime = "nodejs";

type WikidataSearchItem = {
  id: string;
  label: string;
  description?: string;
};

type WikidataSearchResponse = {
  search?: WikidataSearchItem[];
};

type WikidataEntity = {
  claims?: {
    /** Countries. */
    P17?: WikidataClaim[];
    /** Pictures. */
    P18?: WikidataClaim[];
  };
};

type WikidataEntitiesResponse = {
  entities?: Record<string, WikidataEntity>;
};

type CommonsMetadataValue = {
  value?: string;
};

type CommonsImageInfo = {
  url?: string;
  thumburl?: string;
  descriptionurl?: string;
  extmetadata?: Record<string, CommonsMetadataValue>;
};

type CommonsResponse = {
  query?: {
    pages?: Record<
      string,
      {
        imageinfo?: CommonsImageInfo[];
      }
    >;
  };
};

type UniversityImageResponse = {
  imageUrl: string | null;
  sourcePage: string | null;
  author: string | null;
  license: string | null;
  licenseUrl: string | null;
};

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function stripHtml(value?: string) {
  if (!value) {
    return null;
  }

  return value
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .trim();
}

function scoreCandidate(
  candidate: WikidataSearchItem,
  universityName: string,
  country: string,
) {
  const label = normalize(candidate.label);
  const description = normalize(candidate.description ?? "");
  const targetName = normalize(universityName);
  const targetCountry = normalize(country);

  let score = 0;

  if (label === targetName) {
    score += 100;
  } else if (
    label.includes(targetName) ||
    targetName.includes(label)
  ) {
    score += 45;
  }

  if (
    /university|college|academy|institute|higher education/.test(
      description,
    )
  ) {
    score += 30;
  }

  if (
    targetCountry &&
    description.includes(targetCountry)
  ) {
    score += 20;
  }

  return score;
}

function fetchJson<T>(url: URL): Promise<T> {
  return askWikimedia<T>(url, {
    headers: {
      "User-Agent":
        "DocRouteStudent/0.1 (https://github.com/SleymZ/docroute-student)",
    },
    seconds: REMEMBER.photo,
  });
}

function createResponse(
  data: UniversityImageResponse,
  maxAge: number = REMEMBER.photo,
) {
  return NextResponse.json(data, {
    headers: {
      "Cache-Control": `public, s-maxage=${maxAge}, stale-while-revalidate=604800`,
    },
  });
}

function emptyResponse(maxAge: number = REMEMBER.none) {
  return createResponse(
    {
      imageUrl: null,
      sourcePage: null,
      author: null,
      license: null,
      licenseUrl: null,
    },
    maxAge,
  );
}

export async function GET(request: NextRequest) {
  const universityName =
    request.nextUrl.searchParams.get("name")?.trim() ?? "";

  const country =
    request.nextUrl.searchParams.get("country")?.trim() ?? "";

  const countryCode =
    request.nextUrl.searchParams.get("code")?.trim().toUpperCase() ?? "";

  if (!universityName || universityName.length > 180) {
    return NextResponse.json(
      {
        error: "A valid university name is required.",
      },
      {
        status: 400,
      },
    );
  }

  try {
    const searchUrl = new URL(
      "https://www.wikidata.org/w/api.php",
    );

    searchUrl.searchParams.set(
      "action",
      "wbsearchentities",
    );
    searchUrl.searchParams.set("search", universityName);
    searchUrl.searchParams.set("language", "en");
    searchUrl.searchParams.set("format", "json");
    searchUrl.searchParams.set("limit", "8");

    const searchResult =
      await fetchJson<WikidataSearchResponse>(searchUrl);

    const candidates = [...(searchResult.search ?? [])]
      .map((candidate) => ({
        ...candidate,
        score: scoreCandidate(
          candidate,
          universityName,
          country,
        ),
      }))
      .filter((candidate) => candidate.score >= 30)
      .sort((a, b) => b.score - a.score);

    if (candidates.length === 0) {
      return emptyResponse();
    }

    const entitiesUrl = new URL(
      "https://www.wikidata.org/w/api.php",
    );

    entitiesUrl.searchParams.set(
      "action",
      "wbgetentities",
    );
    entitiesUrl.searchParams.set(
      "ids",
      candidates.map((candidate) => candidate.id).join("|"),
    );
    entitiesUrl.searchParams.set("props", "claims");
    entitiesUrl.searchParams.set("format", "json");

    const entitiesResult =
      await fetchJson<WikidataEntitiesResponse>(
        entitiesUrl,
      );

    let fileName: string | null = null;

    for (const candidate of candidates) {
      const claims = entitiesResult.entities?.[candidate.id]?.claims;

      // "School of Management" is also the name of one in New York.
      if (!isInCountry(claims?.P17, countryCode)) continue;

      const file = (claims?.P18 ?? [])
        .map((claim) => claim.mainsnak?.datavalue?.value)
        .find((value): value is string => typeof value === "string" && isPhotoFile(value));

      if (file) {
        fileName = file;
        break;
      }
    }

    if (!fileName) {
      return emptyResponse();
    }

    const commonsUrl = new URL(
      "https://commons.wikimedia.org/w/api.php",
    );

    commonsUrl.searchParams.set("action", "query");
    commonsUrl.searchParams.set("prop", "imageinfo");
    commonsUrl.searchParams.set(
      "iiprop",
      "url|extmetadata",
    );
    commonsUrl.searchParams.set("iiurlwidth", "960");
    commonsUrl.searchParams.set(
      "titles",
      `File:${fileName}`,
    );
    commonsUrl.searchParams.set("format", "json");

    const commonsResult =
      await fetchJson<CommonsResponse>(commonsUrl);

    const pages = commonsResult.query?.pages;
    const page = pages
      ? Object.values(pages)[0]
      : undefined;

    const imageInfo = page?.imageinfo?.[0];

    if (!imageInfo) {
      return emptyResponse();
    }

    const metadata = imageInfo.extmetadata;

    return createResponse({
      imageUrl:
        imageInfo.thumburl ?? imageInfo.url ?? null,
      sourcePage: imageInfo.descriptionurl ?? null,
      author: shortPhotoAuthor(stripHtml(metadata?.Artist?.value)),
      license:
        stripHtml(metadata?.LicenseShortName?.value),
      licenseUrl:
        metadata?.LicenseUrl?.value ?? null,
    });
  } catch (error) {
    console.error(
      "University image lookup failed:",
      error,
    );

    return emptyResponse(REMEMBER.failure);
  }
}