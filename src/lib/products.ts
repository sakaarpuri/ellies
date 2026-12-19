export const arohini = {
  id: "arohini",
  name: "Arohini",
  subtitle: "Women's wellness, 40+",
  description:
    "Arohini blends seven Ayurvedic botanicals in an elixir for women 40 and over, from perimenopause through menopause and beyond.",
  formulation: "Sugar-free, with no artificial sweeteners",
  price: 270,
  size: "200 ml",
  image: "/images/arohini.webp",
  path: "/products/arohini",
  deliveryEstimate: "Typically delivered in 7 days within India.",
  updatedAt: "2026-12-19",
};

export const arohiniBundle = { quantity: 3, discountPercent: 10 } as const;
export const arohiniBundleMessage =
  `Save ${arohiniBundle.discountPercent}% on every set of ${arohiniBundle.quantity} bottles.`;

export function getArohiniPrice(quantity: number) {
  const subtotal = quantity * arohini.price;
  const bundles = Math.floor(quantity / arohiniBundle.quantity);
  const discount =
    (bundles * arohiniBundle.quantity * arohini.price * arohiniBundle.discountPercent) / 100;
  return { subtotal, discount, total: subtotal - discount };
}

export const arohiniQualityStatement =
  "For a question about a specific bottle, include the batch number from the label.";

export const arohiniPhotos = [
  { src: "/images/arohini-arch.webp", alt: "Arohini women's wellness 40+ elixir, 200 ml bottle and box", width: 1036, height: 1518 },
  { src: "/images/arohini-morning.webp", alt: "Woman holding an Arohini bottle at a bright breakfast table", width: 900, height: 1200 },
] as const;

export const arohiniFaqs = [
  {
    question: "What is Arohini?",
    answer: `${arohini.description} The ${arohini.size} bottle contains a sugar-free elixir with no artificial sweeteners.`,
  },
  {
    question: "Which ingredients are in Arohini?",
    answer: "Arohini combines Shatavari, Moringa, Ashoka, Guduchi, Amalaki, Brahmi and Ashwagandha. Follow the full ingredient information and directions on your bottle.",
  },
  {
    question: "How can I ask about a batch?",
    answer: `${arohiniQualityStatement} Email support@elliesbotanics.com.`,
  },
  {
    question: "How should I use Arohini?",
    answer: "Follow the directions and warnings on your bottle, or the advice of your qualified practitioner. Do not exceed the labelled dose. If you take medication or have a health condition, check with your practitioner before use.",
  },
  {
    question: "Can I return an order or ask for a refund?",
    answer: "Email support@elliesbotanics.com with your order reference and what happened. Please contact us before sending anything back. See Shipping, returns and refunds for help with your order.",
  },
  {
    question: "What happens after I order?",
    answer: "After successful payment, you will see your order confirmation and reference. A confirmation email is sent to the address you provide. Please keep your order reference for any questions.",
  },
  {
    question: "How much does Arohini cost, and where do you deliver?",
    answer: `Arohini costs Rs.${arohini.price} for a 200 ml bottle, with free delivery within India. ${arohini.deliveryEstimate}`,
  },
] as const;

export const arohiniPackHighlights = [
  "Seven botanicals",
  "Sugar-free",
  "No artificial sweeteners",
] as const;

export const arohiniBotanicals = [
  {
    name: "Shatavari",
    latin: "Asparagus racemosus",
    alt: "Shatavari roots and fine green foliage",
    use: "A climbing asparagus with clusters of tuberous roots.",
  },
  {
    name: "Moringa",
    latin: "Moringa oleifera",
    alt: "A moringa cutting with clusters of small oval green leaves",
    use: "Leafy greens for everyday nourishment.",
  },
  {
    name: "Ashoka",
    latin: "Saraca asoca",
    alt: "A cluster of orange and yellow ashoka flowers",
    use: "An evergreen tree with clusters of orange-red flowers.",
  },
  {
    name: "Guduchi",
    latin: "Tinospora cordifolia",
    alt: "Heart-shaped green leaves of the guduchi vine",
    use: "A climbing vine with heart-shaped leaves.",
  },
  {
    name: "Amalaki",
    latin: "Phyllanthus emblica",
    alt: "Pale green amalaki fruits with faint ridges",
    use: "Also called amla or Indian gooseberry.",
  },
  {
    name: "Brahmi",
    latin: "Bacopa monnieri",
    alt: "Brahmi stems with small green leaves and white flowers",
    use: "A creeping herb with small, fleshy leaves.",
  },
  {
    name: "Ashwagandha",
    latin: "Withania somnifera",
    alt: "Ashwagandha roots, broad green leaves and orange berries",
    use: "A shrub with small red berries in papery husks.",
  },
] as const;
