import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useMarket } from "@/funnel/markets";

const FAQ = () => {
  const market = useMarket();
  // Board FAQ (docs/REUNIAO_01_BOARD.md section 2, rev. 2 answers from
  // docs/BOARD_DECISIONS.md section 5).
  const faqs = [
    {
      question: "Is this the same as the government booklet?",
      answer:
        "No. The booklet tells you what to prepare. The Red Folder is your family's filled-in version: names, doses, numbers, meeting points.",
    },
    {
      question: "Where is my data stored?",
      answer:
        "Your answers and your PDF are created and kept on this device. We only store your email and payment receipt. Switch off Wi-Fi after the page loads if you want to check.",
    },
    {
      question: "Do I need an account?",
      answer:
        "No. After payment you download the PDF here, and we email you a link to unlock the download on another device.",
    },
    {
      question: "Can I use it on another device?",
      answer:
        "Yes, with the unlock link, but you'll fill it in again there. Your answers never travel between devices. That's the point.",
    },
    {
      question: `Is it really ${market.price.label} once?`,
      answer: "Yes. One payment, no renewal.",
    },
    {
      question: "What if it's not useful?",
      answer: "Email us within 14 days and we refund you.",
    },
  ];

  return (
    <section id="faq" className="bg-section py-16 sm:py-20">
      <div className="container-narrow section-padding">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
            Frequently asked questions
          </h2>
          <p className="text-lg text-muted-foreground">
            Everything you need to know about am-i-ready.com
          </p>
        </div>

        <Accordion type="single" collapsible className="w-full">
          {faqs.map((faq, index) => (
            <AccordionItem key={index} value={`item-${index}`} className="border-b border-border/50">
              <AccordionTrigger className="text-left font-semibold text-foreground hover:text-primary py-5">
                {faq.question}
              </AccordionTrigger>
              <AccordionContent className="text-muted-foreground pb-5 leading-relaxed">
                {faq.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
};

export default FAQ;
