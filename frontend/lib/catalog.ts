export type FitSlug = "straight" | "relaxed" | "wide";

export type Fit = {
  slug: FitSlug;
  index: string;
  name: string;
  caption: string;
  title: string;
  description: string;
  facts: string[];
  image: string;
  alt: string;
};

export type GuideSlug = "waist" | "thigh" | "rise" | "length";

export type FitGuide = {
  slug: GuideSlug;
  label: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  note: string;
};

export type Product = {
  id: string;
  index: string;
  fit: FitSlug;
  name: string;
  label: string;
  price: number;
  description: string;
  image: string;
  alt: string;
};

export const fits: Fit[] = [
  {
    slug: "straight",
    index: "01",
    name: "Straight",
    caption: "Clean from hip to hem",
    title: "Clean without feeling tight.",
    description: "Room through the thigh, a considered rise, and a leg that stays easy from knee to hem.",
    facts: ["Roomy thigh", "Mid-rise", "Easy leg"],
    image: "/product-classic-straight.jpg",
    alt: "A model wearing straight dark indigo jeans",
  },
  {
    slug: "relaxed",
    index: "02",
    name: "Relaxed",
    caption: "Room to move",
    title: "Ease where your day needs it.",
    description: "A little more space through the seat and thigh, with enough structure to keep the shape intentional.",
    facts: ["Easy seat", "Soft rise", "Relaxed leg"],
    image: "/product-relaxed-fit.jpg",
    alt: "A model wearing relaxed mid-blue jeans",
  },
  {
    slug: "wide",
    index: "03",
    name: "Wide",
    caption: "Intentional volume",
    title: "A stronger silhouette, made easy.",
    description: "Volume from hip to hem with a clean fall, designed to move without swallowing the person wearing it.",
    facts: ["Balanced seat", "Higher rise", "Full leg"],
    image: "/product-wide-leg.jpg",
    alt: "A model wearing wide-leg dark indigo jeans",
  },
];

export const fitGuides: FitGuide[] = [
  {
    slug: "waist",
    label: "Waist gaps",
    title: "A fit that balances waist and seat.",
    description: "We adjust the waist and seat together to help the waistband sit comfortably while keeping the overall fit balanced.",
    image: "/product-classic-straight.jpg",
    imageAlt: "A model wearing straight dark indigo jeans, showing the waist and seat",
    note: "Waist / seat balance",
  },
  {
    slug: "thigh",
    label: "Thighs",
    title: "Comfort through the thigh.",
    description: "The pattern can allow more ease through the thigh while keeping the rest of the silhouette balanced.",
    image: "/product-relaxed-fit.jpg",
    imageAlt: "A model wearing relaxed mid-blue jeans with room through the thigh",
    note: "Thigh / leg ease",
  },
  {
    slug: "rise",
    label: "Rise",
    title: "A rise that feels comfortable.",
    description: "We adjust the front and back rise together so the waistband sits where it should when you sit, stand, and move.",
    image: "/product-tapered-fit.jpg",
    imageAlt: "A model wearing dark-rinse tapered jeans",
    note: "Front / back rise",
  },
  {
    slug: "length",
    label: "Length",
    title: "A hem at your preferred length.",
    description: "Start with the leg shape you like, then finish the inseam for your shoes and the way you actually wear denim.",
    image: "/product-wide-leg.jpg",
    imageAlt: "A model wearing wide-leg jeans with a full-length hem",
    note: "Hem / break",
  },
];

export const products: Product[] = [
  {
    id: "straight-01",
    index: "01",
    fit: "straight",
    name: "Straight 01",
    label: "Straight",
    price: 6900,
    description: "Room through the thigh. Clean from knee to hem.",
    image: "/product-classic-straight.jpg",
    alt: "A model wearing straight dark indigo jeans",
  },
  {
    id: "relaxed-02",
    index: "02",
    fit: "relaxed",
    name: "Relaxed 02",
    label: "Relaxed",
    price: 6900,
    description: "More ease through the seat and leg. Built for movement.",
    image: "/product-relaxed-fit.jpg",
    alt: "A model wearing relaxed mid-blue jeans",
  },
  {
    id: "wide-03",
    index: "03",
    fit: "wide",
    name: "Wide 03",
    label: "Wide",
    price: 7400,
    description: "Intentional volume from hip to hem. A stronger silhouette.",
    image: "/product-wide-leg.jpg",
    alt: "A model wearing wide-leg dark indigo jeans",
  },
];

export const formatPrice = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
