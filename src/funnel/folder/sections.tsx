import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  BLOOD_TYPES,
  MAX_PEOPLE,
  MAX_PETS,
  NEEDS,
  emptyPerson,
  type BloodType,
  type Contact,
  type Folder,
  type Need,
  type PetEntry,
  petEntries,
} from "../folder";
import type { HouseholdCheck } from "../householdCheck";
import { Field } from "./Field";
import { DocumentCatalog } from "./DocumentCatalog";
import { FOLDER } from "../copy/en";
import { useMarket } from "../markets";
import { ChoiceCard, ChoiceGroup, LocalOnlyBadge } from "../check/controls";
import { isPostcode4, postcodeFromAddress } from "../data/nl/postcode";

export interface SectionProps {
  folder: Folder;
  onChange: (folder: Folder) => void;
  /** The household check, for the optional blocks that only apply to some households (pets). */
  check: HouseholdCheck;
}

/** One row per animal: the stored ones, or one empty row per species named on /start. */
function petRows(folder: Folder, check: HouseholdCheck): PetEntry[] {
  // Stored rows as typed (not trimmed), so the cursor never jumps while editing.
  return folder.pets.length ? folder.pets : petEntries(folder, check);
}

/** V2-3, Netherlands only: the optional 4-digit postcode, with a suggestion taken from the address on the device. */
function PostcodeField({ folder, onChange }: Pick<SectionProps, "folder" | "onChange">) {
  const value = folder.postcode ?? "";
  const suggestion = postcodeFromAddress(folder.homeAddress);
  const invalid = value !== "" && !isPostcode4(value);
  return (
    <div className="space-y-2">
      <Field
        label={FOLDER.postcodeLabel}
        value={value}
        onChange={(v) => onChange({ ...folder, postcode: v.replace(/\D/g, "").slice(0, 4) })}
        placeholder="3581"
        hint={FOLDER.postcodeHint}
      />
      {invalid && (
        <p role="alert" className="text-sm text-destructive">
          {FOLDER.postcodeInvalid}
        </p>
      )}
      {suggestion && suggestion !== value && (
        <Button type="button" variant="outline" className="h-11" onClick={() => onChange({ ...folder, postcode: suggestion })}>
          {FOLDER.postcodeSuggest(suggestion)}
        </Button>
      )}
    </div>
  );
}

/** Section 1: the people in the household. */
export function PeopleSection({ folder, onChange, check }: SectionProps) {
  const market = useMarket();
  const setPerson = (index: number, patch: Partial<Folder["people"][number]>) =>
    onChange({ ...folder, people: folder.people.map((p, i) => (i === index ? { ...p, ...patch } : p)) });

  return (
    <div className="space-y-6">
      <LocalOnlyBadge />
      <p className="text-sm text-ink-muted">
        One block per person. A doctor or a neighbour who finds the folder should be able to read it.
      </p>
      <Field
        label={FOLDER.addressLabel}
        multiline
        value={folder.homeAddress}
        onChange={(homeAddress) => onChange({ ...folder, homeAddress })}
        hint={FOLDER.addressHint(market)}
      />
      {market.id === "nl" && <PostcodeField folder={folder} onChange={onChange} />}
      {folder.people.map((person, i) => (
        <fieldset key={i} className="space-y-4 rounded-[4px] border border-rule bg-paper-raised p-4 md:p-5" aria-label={`Person ${i + 1}`}>
          <div className="flex items-center justify-between">
            <legend className="px-1 font-semibold text-ink">Person {i + 1}</legend>
            {folder.people.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                className="h-11"
                onClick={() => onChange({ ...folder, people: folder.people.filter((_, j) => j !== i) })}
              >
                <Trash2 className="h-4 w-4 mr-1" />
                Remove
              </Button>
            )}
          </div>
          <Field label="Full name" value={person.name} onChange={(name) => setPerson(i, { name })} />
          <Field label="Date of birth" type="date" value={person.dateOfBirth} onChange={(dateOfBirth) => setPerson(i, { dateOfBirth })} />
          <Field label="Allergies" value={person.allergies} onChange={(allergies) => setPerson(i, { allergies })} placeholder="e.g. penicillin, peanuts" />
          <Field
            label="Medication and dose"
            multiline
            value={person.medication}
            onChange={(medication) => setPerson(i, { medication })}
            placeholder="e.g. Metformin 500 mg, twice a day"
          />
          <BloodTypeSelect value={person.bloodType} onChange={(bloodType) => setPerson(i, { bloodType })} />
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-ink">{FOLDER.needsLabel}</p>
            <ChoiceGroup
              label={`${FOLDER.needsLabel}, person ${i + 1}`}
              multi
              columns={3}
              options={FOLDER.needsOptions}
              selected={person.needs}
              onToggle={(value) => {
                const need = value as Need;
                if (!NEEDS.includes(need)) return;
                setPerson(i, { needs: person.needs.includes(need) ? person.needs.filter((n) => n !== need) : [...person.needs, need] });
              }}
            />
            <p className="text-xs text-ink-muted">Printed for responders on page 1 and the fridge sheet.</p>
          </div>
        </fieldset>
      ))}
      {folder.people.length < MAX_PEOPLE && (
        <Button type="button" variant="outline" className="h-11" onClick={() => onChange({ ...folder, people: [...folder.people, emptyPerson()] })}>
          <Plus className="h-4 w-4 mr-1" />
          Add a person
        </Button>
      )}
      {check.pets.some((p) => p !== "none") && <PetsBlock folder={folder} onChange={onChange} check={check} />}
    </div>
  );
}

function PetsBlock({ folder, onChange, check }: SectionProps) {
  const rows = petRows(folder, check);
  const setRow = (index: number, patch: Partial<PetEntry>) => onChange({ ...folder, pets: rows.map((p, i) => (i === index ? { ...p, ...patch } : p)) });
  return (
    <fieldset className="space-y-4 rounded-[4px] border border-rule bg-paper-raised p-4 md:p-5" aria-label={FOLDER.petsTitle}>
      <legend className="px-1 font-semibold text-ink">{FOLDER.petsTitle}</legend>
      <p className="text-xs text-ink-muted">{FOLDER.optionalNote}</p>
      {rows.map((pet, i) => (
        <div key={i} className="grid grid-cols-2 gap-3">
          <Field label={`${FOLDER.petName} ${i + 1}`} value={pet.name} onChange={(name) => setRow(i, { name })} />
          <Field label={`${FOLDER.petSpecies} ${i + 1}`} value={pet.species} onChange={(species) => setRow(i, { species })} placeholder="e.g. dog, cat, rabbit" />
        </div>
      ))}
      {rows.length < MAX_PETS && (
        <Button type="button" variant="outline" className="h-11" onClick={() => onChange({ ...folder, pets: [...rows, { name: "", species: "" }] })}>
          <Plus className="h-4 w-4 mr-1" />
          {FOLDER.addPet}
        </Button>
      )}
    </fieldset>
  );
}

function BloodTypeSelect({ value, onChange }: { value: BloodType; onChange: (value: BloodType) => void }) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-ink">
        Blood type
      </p>
      <div role="radiogroup" aria-label="Blood type" className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {BLOOD_TYPES.map((type) => (
          <ChoiceCard key={type} compact label={type || "Don't know"} selected={value === type} onSelect={() => onChange(type)} />
        ))}
      </div>
    </div>
  );
}

function ContactFields({ title, contact, onChange }: { title: string; contact: Contact; onChange: (c: Contact) => void }) {
  return (
    <fieldset className="space-y-4 rounded-[4px] border border-rule bg-paper-raised p-4 md:p-5" aria-label={title}>
      <legend className="px-1 font-semibold text-ink">{title}</legend>
      <Field label="Name" value={contact.name} onChange={(name) => onChange({ ...contact, name })} />
      <Field label="Phone" type="tel" value={contact.phone} onChange={(phone) => onChange({ ...contact, phone })} />
      <Field label="Relation" value={contact.relation} onChange={(relation) => onChange({ ...contact, relation })} placeholder="e.g. neighbour, sister, GP" />
    </fieldset>
  );
}

/** Section 2: three local contacts and one outside the area. */
export function ContactsSection({ folder, onChange }: SectionProps) {
  const setLocal = (index: number, contact: Contact) => {
    const local = [...folder.localContacts] as Folder["localContacts"];
    local[index] = contact;
    onChange({ ...folder, localContacts: local });
  };
  return (
    <div className="space-y-6">
      <LocalOnlyBadge />
      <p className="text-sm text-ink-muted">
        Phones die. Write the numbers down here so they are on paper when you need them.
      </p>
      {folder.localContacts.map((contact, i) => (
        <ContactFields key={i} title={`Local contact ${i + 1}`} contact={contact} onChange={(c) => setLocal(i, c)} />
      ))}
      <ContactFields
        title="Out-of-area contact"
        contact={folder.outOfAreaContact}
        onChange={(outOfAreaContact) => onChange({ ...folder, outOfAreaContact })}
      />
      <p className="text-xs text-ink-muted">
        Someone outside your region. When local lines are busy, everyone calls this person to pass messages.
      </p>
      <NeighboursBlock folder={folder} onChange={onChange} />
    </div>
  );
}

function NeighboursBlock({ folder, onChange }: Pick<SectionProps, "folder" | "onChange">) {
  const set = (key: "weCheckOn" | "checkOnUs", index: number, patch: Partial<Contact>) => {
    const pair = [...folder.neighbours[key]] as [Contact, Contact];
    pair[index] = { ...pair[index], ...patch };
    onChange({ ...folder, neighbours: { ...folder.neighbours, [key]: pair } });
  };
  return (
    <fieldset className="space-y-4 rounded-[4px] border border-rule bg-paper-raised p-4 md:p-5" aria-label={FOLDER.neighboursTitle}>
      <legend className="px-1 font-semibold text-ink">{FOLDER.neighboursTitle}</legend>
      <p className="text-xs text-ink-muted">{FOLDER.optionalNote}</p>
      {(["weCheckOn", "checkOnUs"] as const).map((key) =>
        folder.neighbours[key].map((n, i) => (
          <div key={`${key}-${i}`} className="grid grid-cols-2 gap-3">
            <Field label={`${key === "weCheckOn" ? FOLDER.weCheckOn(i + 1) : FOLDER.checkOnUs(i + 1)}: name`} value={n.name} onChange={(name) => set(key, i, { name })} />
            <Field label="Phone" type="tel" value={n.phone} onChange={(phone) => set(key, i, { phone })} />
          </div>
        )),
      )}
    </fieldset>
  );
}

/** Section 3: Plan A (stay home) and Plan B (leave), in your own words. */
export function PlansSection({ folder, onChange }: SectionProps) {
  const { stay, leave } = folder.plans;
  const setStay = (patch: Partial<typeof stay>) => onChange({ ...folder, plans: { ...folder.plans, stay: { ...stay, ...patch } } });
  const setLeave = (patch: Partial<typeof leave>) => onChange({ ...folder, plans: { ...folder.plans, leave: { ...leave, ...patch } } });
  return (
    <div className="space-y-6">
      <fieldset className="space-y-4 rounded-[4px] border border-rule bg-paper-raised p-4 md:p-5" aria-label="Plan A: stay home">
        <legend className="px-1 font-semibold text-ink">Plan A: stay home</legend>
        <Field
          label="Meeting point if you are apart"
          value={stay.meetingPoint}
          onChange={(meetingPoint) => setStay({ meetingPoint })}
          placeholder="e.g. at home; if the street is closed, at the library on Dorpsstraat"
        />
        <Field label="Notes" multiline value={stay.notes} onChange={(notes) => setStay({ notes })} placeholder="Who checks on whom, where the supplies are" />
      </fieldset>
      <fieldset className="space-y-4 rounded-[4px] border border-rule bg-paper-raised p-4 md:p-5" aria-label="Plan B: leave">
        <legend className="px-1 font-semibold text-ink">Plan B: leave</legend>
        <Field
          label="Meeting point outside the neighbourhood"
          value={leave.meetingPoint}
          onChange={(meetingPoint) => setLeave({ meetingPoint })}
          placeholder="e.g. the car park of the sports centre"
        />
        <Field
          label="Where you go"
          value={leave.destination}
          onChange={(destination) => setLeave({ destination })}
          placeholder="e.g. Oma and Opa's house in Zwolle"
        />
        <Field label="Notes" multiline value={leave.notes} onChange={(notes) => setLeave({ notes })} placeholder="How you get there, what you take" />
      </fieldset>
    </div>
  );
}

/** Section 4: where the original documents are, and what to copy. */
export function DocumentsSection({ folder, onChange, check }: SectionProps) {
  const set = (patch: Partial<Folder["documents"]>) => onChange({ ...folder, documents: { ...folder.documents, ...patch } });
  return (
    <div className="space-y-6">
      <p className="text-sm text-ink-muted">
        Write down where things are. Don't type document numbers here: the folder says where to find them.
      </p>
      <Field
        label="Where the originals are"
        multiline
        value={folder.documents.originalsLocation}
        onChange={(originalsLocation) => set({ originalsLocation })}
        placeholder="e.g. passports and insurance policies in the grey box, top shelf of the bedroom wardrobe"
      />
      <Field
        label="What to copy and keep in the folder"
        multiline
        value={folder.documents.copies}
        onChange={(copies) => set({ copies })}
        placeholder="e.g. passports, health insurance cards, home insurance policy, prescriptions"
      />
      <DocumentCatalog folder={folder} onChange={onChange} check={check} />
    </div>
  );
}

/** Section 5: the house, for whoever is home when something goes wrong. */
export function HouseSection({ folder, onChange }: SectionProps) {
  const set = (patch: Partial<Folder["house"]>) => onChange({ ...folder, house: { ...folder.house, ...patch } });
  return (
    <div className="space-y-6">
      <p className="text-sm text-ink-muted">For whoever is home, including a neighbour or a babysitter.</p>
      <Field label="Water shut-off" value={folder.house.water} onChange={(water) => set({ water })} placeholder="e.g. under the stairs, blue tap" />
      <Field label="Gas shut-off" value={folder.house.gas} onChange={(gas) => set({ gas })} placeholder="e.g. next to the meter in the hall cupboard" />
      <Field label="Fuse box" value={folder.house.fuseBox} onChange={(fuseBox) => set({ fuseBox })} placeholder="e.g. meter cupboard by the front door" />
      <Field label="Notes" multiline value={folder.house.notes} onChange={(notes) => set({ notes })} placeholder="e.g. spare key with the neighbours at number 12" />
    </div>
  );
}
