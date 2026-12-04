import { MinusIcon, PlusIcon } from "./Icons.jsx";

// Controlled stepper: parent owns the value (lifting state up). 44px tap targets.
export default function QuantityStepper({ value, min = 1, max = 99, onChange, disabled = false, label = "Quantity" }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" aria-label="Decrease quantity" disabled={disabled || value <= min} onClick={() => onChange(value - 1)}>
        <MinusIcon width={18} height={18} />
      </button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label="Increase quantity" disabled={disabled || value >= max} onClick={() => onChange(value + 1)}>
        <PlusIcon width={18} height={18} />
      </button>
    </div>
  );
}
