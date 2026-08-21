import CatalogApp from "./catalog-app";
import products from "./data/products.json";

export default function Home() {
  return <CatalogApp products={products} />;
}
