import { Users, ClipboardList, Printer } from "lucide-react";
import { HOW_IT_WORKS_ANCHOR } from "@/config/routes";

const NewHowItWorks = () => {
  const steps = [
    {
      icon: Users,
      number: "1",
      title: "Tell us who lives with you",
      description: "Adults, kids, pets, medication, type of home. 2 minutes.",
    },
    {
      icon: ClipboardList,
      number: "2",
      title: "Fill in your Red Folder",
      description: "Contacts, meeting points, where your documents are. We pre-fill the 72-hour supply list for your household size.",
    },
    {
      icon: Printer,
      number: "3",
      title: "Print it. Put it with your kit.",
      description: "A 6-page PDF plus 2 bonus sheets (fridge sheet, wallet cards, door sign) that work without power, internet or a charged phone.",
    },
  ];

  return (
    <section id={HOW_IT_WORKS_ANCHOR} className="py-16 md:py-20 bg-background scroll-mt-16">
      <div className="container mx-auto px-4">
        <div className="text-center mb-12">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-3">
            How it works
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
          {steps.map((step) => (
            <div key={step.number} className="relative text-center">
              {/* Connector line (hidden on mobile, last item) */}
              <div className="hidden md:block absolute top-8 left-1/2 w-full h-0.5 bg-gradient-to-r from-primary/20 to-primary/5 -z-10 last:hidden" />
              
              {/* Icon with number */}
              <div className="relative inline-flex mb-4">
                <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                  <step.icon className="h-7 w-7 text-primary" />
                </div>
                <div className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">
                  {step.number}
                </div>
              </div>

              <h3 className="text-lg font-semibold text-foreground mb-2">
                {step.title}
              </h3>
              <p className="text-sm text-muted-foreground">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default NewHowItWorks;
