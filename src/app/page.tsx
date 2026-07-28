import { Hero } from "@/components/sections/hero";
import { Ticker } from "@/components/sections/ticker";
import { Taste } from "@/components/sections/taste";
import { Reasons } from "@/components/sections/reasons";
import { Catalog } from "@/components/sections/catalog";
import { Numbers } from "@/components/sections/numbers";
import { Process } from "@/components/sections/process";
import { Sets } from "@/components/sections/sets";
import { Reviews } from "@/components/sections/reviews";
import { Faq } from "@/components/sections/faq";
import { Order } from "@/components/sections/order";
import { Contacts } from "@/components/sections/contacts";

/**
 * Порядок блоков = сценарий продажи:
 * оффер → аппетит → доверие → выбор → аргументы → производство →
 * наборы → отзывы → вопросы → заказ → контакты.
 */
export default function HomePage() {
  return (
    <>
      <Hero />
      <Ticker />
      <Taste />
      <Reasons />
      <Catalog />
      <Numbers />
      <Process />
      <Sets />
      <Reviews />
      <Faq />
      <Order />
      <Contacts />
    </>
  );
}
