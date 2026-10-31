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

const image = (id: string, width: number, quality = 86) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=${quality}`;

export const fits: Fit[] = [
  {
    slug: "straight",
    index: "01",
    name: "Straight",
    caption: "Clean from hip to hem",
    title: "Clean without feeling tight.",
    description: "Room through the thigh, a considered rise, and a leg that stays easy from knee to hem.",
    facts: ["Roomy thigh", "Mid-rise", "Easy leg"],
    image: image("photo-1515886657613-9f3515b0c78f", 1200),
    alt: "Person wearing a straight denim fit",
  },
  {
    slug: "relaxed",
    index: "02",
    name: "Relaxed",
    caption: "Room to move",
    title: "Ease where your day needs it.",
    description: "A little more space through the seat and thigh, with enough structure to keep the shape intentional.",
    facts: ["Easy seat", "Soft rise", "Relaxed leg"],
    image: image("photo-1475178626620-a4d074967452", 1200),
    alt: "Person wearing relaxed denim jeans",
  },
  {
    slug: "wide",
    index: "03",
    name: "Wide",
    caption: "Intentional volume",
    title: "A stronger silhouette, made easy.",
    description: "Volume from hip to hem with a clean fall, designed to move without swallowing the person wearing it.",
    facts: ["Balanced seat", "Higher rise", "Full leg"],
    image: image("photo-1541099649105-f69ad21f3246", 1200),
    alt: "Person wearing wide leg dark denim jeans",
  },
];

export const fitGuides: FitGuide[] = [
  {
    slug: "waist",
    label: "Waist gaps",
    title: "A fit that balances waist and seat.",
    description: "We adjust the waist and seat together to help the waistband sit comfortably while keeping the overall fit balanced.",
    image: image("photo-1525507119028-ed4c629a60a3", 1200),
    imageAlt: "Close detail of denim fit and stitching",
    note: "Waist / seat balance",
  },
  {
    slug: "thigh",
    label: "Thighs",
    title: "Comfort through the thigh.",
    description: "The pattern can allow more ease through the thigh while keeping the rest of the silhouette balanced.",
    image: image("photo-1548883354-94bcfe321cbb", 1200),
    imageAlt: "Indigo denim with room through the thigh",
    note: "Thigh / leg ease",
  },
  {
    slug: "rise",
    label: "Rise",
    title: "A rise that feels comfortable.",
    description: "We adjust the front and back rise together so the waistband sits where it should when you sit, stand, and move.",
    image: image("photo-1542272604-787c3835535d", 1200),
    imageAlt: "Close-up of dark indigo denim at the waist",
    note: "Front / back rise",
  },
  {
    slug: "length",
    label: "Length",
    title: "A hem at your preferred length.",
    description: "Start with the leg shape you like, then finish the inseam for your shoes and the way you actually wear denim.",
    image: image("photo-1517841905240-472988babdf9", 1200),
    imageAlt: "Person wearing jeans with an intentional hem",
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
    image: image("photo-1548883354-94bcfe321cbb", 1100),
    alt: "Straight dark denim jeans",
  },
  {
    id: "relaxed-02",
    index: "02",
    fit: "relaxed",
    name: "Relaxed 02",
    label: "Relaxed",
    price: 6900,
    description: "More ease through the seat and leg. Built for movement.",
    image: image("photo-1475178626620-a4d074967452", 1100),
    alt: "Relaxed mid-blue denim jeans",
  },
  {
    id: "wide-03",
    index: "03",
    fit: "wide",
    name: "Wide 03",
    label: "Wide",
    price: 7400,
    description: "Intentional volume from hip to hem. A stronger silhouette.",
    image: image("photo-1541099649105-f69ad21f3246", 1100),
    alt: "Wide leg dark denim jeans",
  },
];

export const formatPrice = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
