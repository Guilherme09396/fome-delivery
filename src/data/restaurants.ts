import pizza from "@/assets/rest-pizza.jpg";
import sushi from "@/assets/rest-sushi.jpg";
import acai from "@/assets/rest-acai.jpg";
import tacos from "@/assets/rest-tacos.jpg";
import burger from "@/assets/rest-burger.jpg";
import cafe from "@/assets/rest-cafe.jpg";

export type MenuItem = { id: string; name: string; description: string; price: number; image: string; popular?: boolean };
export type MenuCategory = { name: string; items: MenuItem[] };
export type Restaurant = {
  id: string; name: string; cuisine: string; image: string;
  rating: number; reviews: number;
  deliveryMin: number; deliveryMax: number;
  fee: number; freeDelivery?: boolean; fast?: boolean;
  distanceKm: number; tags: string[]; menu: MenuCategory[];
};

export const restaurants: Restaurant[] = [
  { id: "smashlab", name: "Smash Lab", cuisine: "Hambúrguer Artesanal", image: burger,
    rating: 4.9, reviews: 2840, deliveryMin: 20, deliveryMax: 30, fee: 0, freeDelivery: true, fast: true,
    distanceKm: 1.2, tags: ["Burger", "Artesanal"],
    menu: [
      { name: "Mais Pedidos", items: [
        { id: "b1", name: "Smash Duplo Cheddar", description: "Dois blends de 90g, cheddar inglês fundido, picles e maionese da casa", price: 38.9, image: burger, popular: true },
        { id: "b2", name: "Bacon Lover", description: "Burger 180g, bacon caramelizado, cebola crispy e barbecue defumado", price: 42.5, image: burger, popular: true },
      ]},
      { name: "Clássicos", items: [
        { id: "b3", name: "Cheeseburger Clássico", description: "Pão brioche, blend 150g, cheddar, alface e tomate", price: 29.9, image: burger },
        { id: "b4", name: "Veggie Smash", description: "Burger de grão-de-bico, queijo vegano e maionese de ervas", price: 32.0, image: burger },
      ]},
      { name: "Acompanhamentos", items: [
        { id: "b5", name: "Batata Rústica", description: "Porção generosa com alecrim e flor de sal", price: 18.0, image: burger },
      ]},
    ],
  },
  { id: "tokyobay", name: "Tokyo Bay", cuisine: "Japonesa", image: sushi,
    rating: 4.8, reviews: 1920, deliveryMin: 35, deliveryMax: 50, fee: 7.9,
    distanceKm: 2.4, tags: ["Sushi", "Premium"],
    menu: [
      { name: "Combinados", items: [
        { id: "s1", name: "Combinado 20 peças", description: "Niguiri salmão, joe, uramaki philadelphia e hot roll", price: 89.9, image: sushi, popular: true },
        { id: "s2", name: "Sashimi Salmão 15", description: "15 fatias de salmão fresco corte premium", price: 79.0, image: sushi },
      ]},
      { name: "Hot Rolls", items: [
        { id: "s3", name: "Hot Philadelphia", description: "Empanado, salmão, cream cheese, geleia de pimenta", price: 36.0, image: sushi },
      ]},
    ],
  },
  { id: "napoli", name: "Forno Napoli", cuisine: "Pizza Italiana", image: pizza,
    rating: 4.7, reviews: 1340, deliveryMin: 30, deliveryMax: 45, fee: 0, freeDelivery: true,
    distanceKm: 1.8, tags: ["Pizza", "Forno a lenha"],
    menu: [{ name: "Tradicionais", items: [
      { id: "p1", name: "Margherita D.O.P.", description: "Molho San Marzano, mozzarella fior di latte e manjericão", price: 56.0, image: pizza, popular: true },
      { id: "p2", name: "Pepperoni", description: "Mozzarella e pepperoni picante", price: 62.0, image: pizza },
    ]}],
  },
  { id: "tacolibre", name: "Taco Libre", cuisine: "Mexicana", image: tacos,
    rating: 4.6, reviews: 980, deliveryMin: 25, deliveryMax: 40, fee: 5.9, fast: true,
    distanceKm: 1.5, tags: ["Tacos", "Picante"],
    menu: [{ name: "Tacos", items: [
      { id: "t1", name: "Tacos al Pastor (3)", description: "Carne marinada, abacaxi, cebola, coentro e limão", price: 34.0, image: tacos, popular: true },
    ]}],
  },
  { id: "berryhouse", name: "Berry House", cuisine: "Açaí & Bowls", image: acai,
    rating: 4.9, reviews: 3210, deliveryMin: 15, deliveryMax: 25, fee: 0, freeDelivery: true, fast: true,
    distanceKm: 0.8, tags: ["Saudável", "Frutas"],
    menu: [{ name: "Bowls", items: [
      { id: "a1", name: "Bowl Tropical 500ml", description: "Açaí, banana, granola, morango, mel e leite condensado", price: 28.9, image: acai, popular: true },
    ]}],
  },
  { id: "kofibar", name: "Kofi Bar", cuisine: "Café Especial", image: cafe,
    rating: 4.8, reviews: 720, deliveryMin: 20, deliveryMax: 35, fee: 4.9,
    distanceKm: 1.1, tags: ["Café", "Brunch"],
    menu: [{ name: "Cafés", items: [
      { id: "c1", name: "Latte Especial 300ml", description: "Espresso double shot e leite vaporizado", price: 14.0, image: cafe, popular: true },
    ]}],
  },
];

export const findRestaurant = (id: string) => restaurants.find(r => r.id === id);
export const formatBRL = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
