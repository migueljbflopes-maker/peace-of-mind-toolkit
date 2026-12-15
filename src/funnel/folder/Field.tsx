import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MAX_TEXT } from "../folder";

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  type?: "text" | "tel" | "date";
  hint?: string;
}

/** One labelled builder field. Values are capped at MAX_TEXT characters. */
export function Field({ label, value, onChange, placeholder, multiline, type = "text", hint }: FieldProps) {
  const id = useId();
  const common = {
    id,
    value,
    placeholder,
    maxLength: MAX_TEXT,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value.slice(0, MAX_TEXT)),
  };
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-sm font-medium">
        {label}
      </Label>
      {multiline ? <Textarea {...common} rows={3} /> : <Input {...common} type={type} className="h-11" />}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
