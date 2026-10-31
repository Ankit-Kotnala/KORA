import type { FitSlug, Product } from "@/lib/catalog";

export type StoreCategorySlug = "jeans" | "trousers" | "chinos" | "shorts" | "men" | "women";
export type BottomCategory = "Jeans" | "Trousers" | "Chinos" | "Shorts";

export type StoreProduct = Product & {
  slug: string;
  category: BottomCategory;
  department: "Men" | "Women";
  sizes: string[];
  color: string;
  colorHex: string;
  originalPrice?: number;
  images: string[];
};

const photo = (id: string, width = 1100) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=84`;

const jeansSizes = ["28", "30", "32", "34", "36", "38"];
const trouserSizes = ["28", "30", "32", "34", "36"];

export const categories: { slug: StoreCategorySlug; name: string; description: string; image: string; imageAlt: string }[] = [
  { slug: "jeans", name: "Jeans", description: "Straight, relaxed and wide fits.", image: "/category-jeans.jpg", imageAlt: "Model wearing straight-leg indigo jeans in a warm grey studio" },
  { slug: "trousers", name: "Trousers", description: "Easy shapes for everyday wear.", image: "/category-trousers.jpg", imageAlt: "Model wearing relaxed charcoal trousers in a warm grey studio" },
  { slug: "chinos", name: "Chinos", description: "A clean option beyond denim.", image: "/category-chinos.jpg", imageAlt: "Model wearing sand chinos and a pale blue shirt in a warm grey studio" },
  { slug: "shorts", name: "Shorts", description: "Shorter cuts for warmer days.", image: "/category-shorts.jpg", imageAlt: "Model wearing olive shorts and a cream tee in a warm grey studio" },
];

export const storeProducts: StoreProduct[] = [
  {
    id: "classic-straight-indigo", slug: "classic-straight-indigo", index: "01", fit: "straight", name: "Classic Straight Jeans", label: "Straight fit", price: 2499,
    description: "A straight leg from hip to hem, with an even line through the thigh and lower leg.", image: "/form01-fit-model.jpg", alt: "Classic straight indigo jeans shown full length", images: ["/form01-fit-model.jpg", photo("photo-1548883354-94bcfe321cbb"), photo("photo-1525507119028-ed4c629a60a3")],
    category: "Jeans", department: "Men", sizes: jeansSizes, color: "Mid blue", colorHex: "#385a78",
  },
  {
    id: "relaxed-fit-jeans", slug: "relaxed-fit-jeans", index: "02", fit: "relaxed", name: "Relaxed Fit Jeans", label: "Relaxed fit", price: 2799,
    description: "More room through the seat and thigh, with a relaxed line down the leg.", image: photo("photo-1475178626620-a4d074967452"), alt: "Relaxed fit dark blue jeans", images: [photo("photo-1475178626620-a4d074967452"), photo("photo-1548883354-94bcfe321cbb"), "/form01-fit-model.jpg"],
    category: "Jeans", department: "Men", sizes: jeansSizes, color: "Vintage wash", colorHex: "#7893a5",
  },
  {
    id: "wide-leg-denim", slug: "wide-leg-denim", index: "03", fit: "wide", name: "Wide Leg Jeans", label: "Wide fit", price: 2999,
    description: "A wider leg with room from hip to hem and a looser outline.", image: photo("photo-1541099649105-f69ad21f3246"), alt: "Wide leg indigo denim", images: [photo("photo-1541099649105-f69ad21f3246"), "/form01-fit-model.jpg", photo("photo-1548883354-94bcfe321cbb")],
    category: "Jeans", department: "Men", sizes: jeansSizes, color: "Deep indigo", colorHex: "#173b5d",
  },
  {
    id: "tapered-fit-denim", slug: "tapered-fit-denim", index: "04", fit: "straight", name: "Tapered Fit Jeans", label: "Tapered fit", price: 2699,
    description: "Room through the upper leg, narrowing from the knee toward the ankle.", image: photo("photo-1542272604-787c3835535d"), alt: "Tapered dark denim jeans", images: [photo("photo-1542272604-787c3835535d"), photo("photo-1475178626620-a4d074967452"), "/form01-fit-model.jpg"],
    category: "Jeans", department: "Men", sizes: jeansSizes, color: "Dark rinse", colorHex: "#253646",
  },
  {
    id: "slim-fit-jeans", slug: "slim-fit-jeans", index: "05", fit: "straight", name: "Slim Fit Jeans", label: "Slim fit", price: 2499,
    description: "A closer line through the leg, without the narrow shape of a skinny fit.", image: photo("photo-1515886657613-9f3515b0c78f"), alt: "Slim blue jeans styled for everyday wear", images: [photo("photo-1515886657613-9f3515b0c78f"), photo("photo-1548883354-94bcfe321cbb"), "/form01-fit-model.jpg"],
    category: "Jeans", department: "Women", sizes: jeansSizes, color: "Classic blue", colorHex: "#416a8a",
  },
  {
    id: "black-denim", slug: "black-denim", index: "06", fit: "relaxed", name: "Black Denim", label: "Relaxed fit", price: 2899,
    description: "A relaxed fit in washed black denim, with room through the seat and thigh.", image: photo("photo-1548883354-94bcfe321cbb"), alt: "Black wash denim jeans", images: [photo("photo-1548883354-94bcfe321cbb"), photo("photo-1541099649105-f69ad21f3246"), "/form01-fit-model.jpg"],
    category: "Jeans", department: "Women", sizes: jeansSizes, color: "Washed black", colorHex: "#252626",
  },
  {
    id: "everyday-cargo-trouser", slug: "everyday-cargo-trouser", index: "07", fit: "relaxed", name: "Everyday Cargo Trouser", label: "Relaxed fit", price: 2899,
    description: "A relaxed cargo shape with utility pockets and an easy leg.", image: photo("photo-1473966968600-fa801b869a1a"), alt: "Relaxed cargo trousers in a muted olive shade", images: [photo("photo-1473966968600-fa801b869a1a"), photo("photo-1598033129183-c4f50c736f10"), photo("photo-1515886657613-9f3515b0c78f")],
    category: "Trousers", department: "Men", sizes: trouserSizes, color: "Field olive", colorHex: "#63624a",
  },
  {
    id: "cotton-chino", slug: "cotton-chino", index: "08", fit: "straight", name: "Everyday Chino", label: "Straight fit", price: 2699,
    description: "A straight leg in sand, with a clean shape that sits between casual and dressed up.", image: photo("photo-1598033129183-c4f50c736f10"), alt: "Sand colored chinos", images: [photo("photo-1598033129183-c4f50c736f10"), photo("photo-1473966968600-fa801b869a1a"), "/form01-fit-model.jpg"],
    category: "Chinos", department: "Men", sizes: trouserSizes, color: "Sand", colorHex: "#b4a38a",
  },
  {
    id: "easy-wide-leg-trouser", slug: "easy-wide-leg-trouser", index: "09", fit: "wide", name: "Easy Wide-Leg Trouser", label: "Wide fit", price: 2799,
    description: "A wider leg with a relaxed drape and room through the hip.", image: photo("photo-1525507119028-ed4c629a60a3"), alt: "Light neutral trousers with a relaxed drape", images: [photo("photo-1525507119028-ed4c629a60a3"), photo("photo-1598033129183-c4f50c736f10"), photo("photo-1473966968600-fa801b869a1a")],
    category: "Trousers", department: "Women", sizes: trouserSizes, color: "Oat", colorHex: "#c7baa6",
  },
  {
    id: "weekend-short", slug: "weekend-short", index: "10", fit: "relaxed", name: "Weekend Short", label: "Relaxed fit", price: 1999,
    description: "A relaxed short with a comfortable rise and a clean shape.", image: photo("photo-1591195853828-11db59a44f6b"), alt: "Everyday shorts", images: [photo("photo-1591195853828-11db59a44f6b"), photo("photo-1473966968600-fa801b869a1a"), "/form01-fit-model.jpg"],
    category: "Shorts", department: "Men", sizes: ["28", "30", "32", "34", "36"], color: "Stone", colorHex: "#a89c8a",
  },
  {
    id: "denim-short", slug: "denim-short", index: "11", fit: "straight", name: "Denim Short", label: "Straight fit", price: 2199,
    description: "A straight denim short with a clean line above the knee.", image: photo("photo-1542272604-787c3835535d"), alt: "Blue denim shorts", images: [photo("photo-1542272604-787c3835535d"), photo("photo-1591195853828-11db59a44f6b"), "/form01-fit-model.jpg"],
    category: "Shorts", department: "Women", sizes: ["28", "30", "32", "34", "36"], color: "Mid blue", colorHex: "#55728a",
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

export function fitSlugFrom(value: string): FitSlug {
  return value === "wide" || value === "relaxed" ? value : "straight";
}
