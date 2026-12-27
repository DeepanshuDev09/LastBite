export const demoUsers = [
  { id: "10000000-0000-4000-8000-000000000001", name: "Maya's Kitchen", phone: "9000000001", role: "seller", fssai_number: "11223344556677" },
  { id: "10000000-0000-4000-8000-000000000002", name: "Aarav", phone: "9000000002", role: "customer", fssai_number: null },
  { id: "10000000-0000-4000-8000-000000000003", name: "Diya", phone: "9000000003", role: "customer", fssai_number: null },
  { id: "10000000-0000-4000-8000-000000000004", name: "ShareShelf NGO", phone: "9000000004", role: "ngo", fssai_number: null },
];

const hoursFromNow = (hours) => new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();

export const demoListings = [
  { id: "20000000-0000-4000-8000-000000000001", seller_id: demoUsers[0].id, title: "Paneer tikka lunch bowl", quantity: 6, price: 180, created_at: hoursFromNow(-0.25), prepared_at: hoursFromNow(-1), consume_by: hoursFromNow(5), pickup_deadline: hoursFromNow(1), allergens: ["dairy"], taste_available: true },
  { id: "20000000-0000-4000-8000-000000000002", seller_id: demoUsers[0].id, title: "Fresh masala dosa pack", quantity: 4, price: 120, created_at: hoursFromNow(-0.2), prepared_at: hoursFromNow(-0.7), consume_by: hoursFromNow(6), pickup_deadline: hoursFromNow(2), allergens: ["gluten"], taste_available: true },
  { id: "20000000-0000-4000-8000-000000000003", seller_id: demoUsers[0].id, title: "Seasonal veg pulao", quantity: 8, price: 150, created_at: hoursFromNow(-0.15), prepared_at: hoursFromNow(-0.5), consume_by: hoursFromNow(7), pickup_deadline: hoursFromNow(3), allergens: [], taste_available: false },
  { id: "20000000-0000-4000-8000-000000000004", seller_id: demoUsers[0].id, title: "Chocolate banana loaf", quantity: 3, price: 100, created_at: hoursFromNow(-0.1), prepared_at: hoursFromNow(-0.4), consume_by: hoursFromNow(8), pickup_deadline: hoursFromNow(4), allergens: ["gluten", "dairy"], taste_available: true },
  { id: "20000000-0000-4000-8000-000000000005", seller_id: demoUsers[0].id, title: "Homestyle rajma chawal", quantity: 5, price: 160, created_at: hoursFromNow(-0.05), prepared_at: hoursFromNow(-0.3), consume_by: hoursFromNow(9), pickup_deadline: hoursFromNow(5), allergens: [], taste_available: false },
];
