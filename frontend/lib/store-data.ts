import type { FitSlug, Product } from "@/lib/catalog";

export type StoreCategorySlug = "jeans" | "trousers" | "chinos" | "shorts" | "men" | "women";
export type BottomCategory = "Jeans" | "Trousers" | "Chinos" | "Shorts";
export type StoreModel = "Men" | "Women";

export type StoreModelView = {
  images: string[];
  alt: string;
};

export type StoreProduct = Product & {
  slug: string;
  category: BottomCategory;
  department: "Men" | "Women";
  sizes: string[];
  color: string;
  colorHex: string;
  originalPrice?: number;
  images: string[];
  imageFit?: "contain";
  modelViews?: Partial<Record<StoreModel, StoreModelView>>;
};

const jeansSizes = ["28", "30", "32", "34", "36", "38"];
const trouserSizes = ["28", "30", "32", "34", "36"];

export const categories: { slug: StoreCategorySlug; name: string; description: string; image: string; imageAlt: string }[] = [
  { slug: "jeans", name: "Jeans", description: "Straight, relaxed and wide fits.", image: "/kora-category-jeans.jpg", imageAlt: "A woman standing in mid-blue straight-leg jeans" },
  { slug: "trousers", name: "Trousers", description: "Easy shapes for everyday wear.", image: "/kora-category-trousers.jpg", imageAlt: "A man seated on a studio block in charcoal trousers" },
  { slug: "chinos", name: "Chinos", description: "A clean option beyond denim.", image: "/kora-category-chinos.jpg", imageAlt: "A woman walking in sand chinos and a pale blue shirt" },
  { slug: "shorts", name: "Shorts", description: "Shorter cuts for warmer days.", image: "/kora-category-shorts.jpg", imageAlt: "A man leaning against a warm stone wall in olive shorts" },
];

export const storeProducts: StoreProduct[] = [
  {
    id: "classic-straight-indigo", slug: "classic-straight-indigo", index: "01", fit: "straight", name: "Classic Straight Jeans", label: "Straight fit", price: 2499,
    description: "A straight leg from hip to hem, with an even line through the thigh and lower leg.", image: "/product-classic-straight.jpg", alt: "A model wearing dark indigo straight-leg jeans", images: ["/product-classic-straight.jpg"],
    category: "Jeans", department: "Men", sizes: jeansSizes, color: "Mid blue", colorHex: "#385a78",
  },
  {
    id: "relaxed-fit-jeans", slug: "relaxed-fit-jeans", index: "02", fit: "relaxed", name: "Relaxed Fit Jeans", label: "Relaxed fit", price: 2799,
    description: "More room through the seat and thigh, with a relaxed line down the leg.", image: "/product-relaxed-fit.jpg", alt: "A model wearing relaxed-fit vintage blue jeans", images: ["/product-relaxed-fit.jpg"],
    category: "Jeans", department: "Men", sizes: jeansSizes, color: "Vintage wash", colorHex: "#7893a5",
  },
  {
    id: "wide-leg-denim", slug: "wide-leg-denim", index: "03", fit: "wide", name: "Wide Leg Jeans", label: "Wide fit", price: 2999,
    description: "A wider leg with room from hip to hem and a looser outline.", image: "/product-wide-leg.jpg", alt: "A model wearing deep indigo wide-leg jeans", images: ["/product-wide-leg.jpg"],
    category: "Jeans", department: "Men", sizes: jeansSizes, color: "Deep indigo", colorHex: "#173b5d",
  },
  {
    id: "tapered-fit-denim", slug: "tapered-fit-denim", index: "04", fit: "straight", name: "Tapered Fit Jeans", label: "Tapered fit", price: 2699,
    description: "Room through the upper leg, narrowing from the knee toward the ankle.", image: "/product-tapered-fit.jpg", alt: "A model wearing dark-rinse tapered jeans", images: ["/product-tapered-fit.jpg"],
    category: "Jeans", department: "Men", sizes: jeansSizes, color: "Dark rinse", colorHex: "#253646",
  },
  {
    id: "slim-fit-jeans", slug: "slim-fit-jeans", index: "05", fit: "straight", name: "Slim Fit Jeans", label: "Slim fit", price: 2499,
    description: "A closer line through the leg, without the narrow shape of a skinny fit.", image: "/product-slim-fit.jpg", alt: "A model wearing mid-blue slim-fit jeans", images: ["/product-slim-fit.jpg"],
    category: "Jeans", department: "Women", sizes: jeansSizes, color: "Classic blue", colorHex: "#416a8a",
  },
  {
    id: "black-denim", slug: "black-denim", index: "06", fit: "relaxed", name: "Black Denim", label: "Relaxed fit", price: 2899,
    description: "A relaxed fit in washed black denim, with room through the seat and thigh.", image: "/product-black-denim.jpg", alt: "A model wearing relaxed washed-black jeans", images: ["/product-black-denim.jpg"],
    category: "Jeans", department: "Women", sizes: jeansSizes, color: "Washed black", colorHex: "#252626",
  },
  {
    id: "everyday-cargo-trouser", slug: "everyday-cargo-trouser", index: "07", fit: "relaxed", name: "Everyday Cargo Trouser", label: "Relaxed fit", price: 2899,
    description: "A relaxed cargo shape with utility pockets and an easy leg.", image: "/product-cargo-trouser.jpg", alt: "A model wearing relaxed olive cargo trousers", images: ["/product-cargo-trouser.jpg"],
    category: "Trousers", department: "Men", sizes: trouserSizes, color: "Field olive", colorHex: "#63624a", imageFit: "contain",
  },
  {
    id: "cotton-chino", slug: "cotton-chino", index: "08", fit: "straight", name: "Everyday Chino", label: "Straight fit", price: 2699,
    description: "A straight leg in sand, with a clean shape that sits between casual and dressed up.", image: "/product-everyday-chino.jpg", alt: "A model wearing straight-fit sand chinos", images: ["/product-everyday-chino.jpg"],
    category: "Chinos", department: "Men", sizes: trouserSizes, color: "Sand", colorHex: "#b4a38a", imageFit: "contain",
  },
  {
    id: "easy-wide-leg-trouser", slug: "easy-wide-leg-trouser", index: "09", fit: "wide", name: "Easy Wide-Leg Trouser", label: "Wide fit", price: 2799,
    description: "A wider leg with a relaxed drape and room through the hip.", image: "/product-wide-leg-trouser.jpg", alt: "A model wearing oat-colored wide-leg trousers", images: ["/product-wide-leg-trouser.jpg"],
    category: "Trousers", department: "Women", sizes: trouserSizes, color: "Oat", colorHex: "#c7baa6", imageFit: "contain",
  },
  {
    id: "weekend-short", slug: "weekend-short", index: "10", fit: "relaxed", name: "Weekend Short", label: "Relaxed fit", price: 1999,
    description: "A relaxed short with a comfortable rise and a clean shape.", image: "/product-weekend-short.jpg", alt: "A model wearing relaxed stone-colored shorts", images: ["/product-weekend-short.jpg"],
    category: "Shorts", department: "Men", sizes: ["28", "30", "32", "34", "36"], color: "Stone", colorHex: "#a89c8a", imageFit: "contain",
  },
  {
    id: "denim-short", slug: "denim-short", index: "11", fit: "straight", name: "Denim Short", label: "Straight fit", price: 2199,
    description: "A straight denim short with a clean line above the knee.", image: "/product-denim-short.jpg", alt: "A model wearing straight-fit blue denim shorts", images: ["/product-denim-short.jpg"],
    category: "Shorts", department: "Women", sizes: ["28", "30", "32", "34", "36"], color: "Mid blue", colorHex: "#55728a", imageFit: "contain",
    modelViews: {
      Women: { images: ["/product-denim-short.jpg"], alt: "A woman wearing straight-fit mid-blue denim shorts" },
      Men: { images: ["/product-denim-short-men.jpg"], alt: "A man wearing straight-fit mid-blue denim shorts" },
    },
  },
];

export function getCategoryTitle(slug: StoreCategorySlug) {
  if (slug === "men") return "Men’s bottoms";
  if (slug === "women") return "Women’s bottoms";
  return categories.find((category) => category.slug === slug)?.name ?? "Bottoms";
}

export function productsForCategory(slug: StoreCategorySlug): StoreProduct[] {
  if (slug === "men" || slug === "women") {
    const department = slug === "men" ? "Men" : "Women";
    return storeProducts.filter((product) => product.department === department);
  }
  const category = categories.find((item) => item.slug === slug)?.name;
  return storeProducts.filter((product) => product.category === category);
}

export function categorySlugFromSearch(query: string): StoreCategorySlug | null {
  const words = query.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean);
  const has = (...terms: string[]) => terms.some((term) => words.includes(term));

  // Prefer a garment type over a department when a query includes both (e.g. "women's shorts").
  if (has("short", "shorts")) return "shorts";
  if (has("chino", "chinos")) return "chinos";
  if (has("trouser", "trousers", "pant", "pants")) return "trousers";
  if (has("jean", "jeans", "denim")) return "jeans";
  if (has("men", "mens", "man", "male")) return "men";
  if (has("women", "womens", "woman", "female")) return "women";
  return null;
}

export function fitSlugFrom(value: string): FitSlug {
  return value === "wide" || value === "relaxed" ? value : "straight";
}
