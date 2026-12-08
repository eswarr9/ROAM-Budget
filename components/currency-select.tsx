import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { CURRENCIES, CURRENCY_CODES } from "@/lib/finance/currency";

export function CurrencySelect(props: React.ComponentProps<typeof NativeSelect>) {
  return (
    <NativeSelect {...props}>
      {CURRENCY_CODES.map((code) => (
        <NativeSelectOption key={code} value={code}>
          {code} – {CURRENCIES[code].name}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
