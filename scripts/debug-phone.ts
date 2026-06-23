import { parsePhoneNumberFromString } from "libphonenumber-js/max";

const tests = [
  "218915551234",
  "+218915551235",
  "+218912345678",
  "+218915551234",
  "+218 91 555 1234",
];

for (const t of tests) {
  const candidate = t.startsWith("+") ? t : `+${t}`;
  const p = parsePhoneNumberFromString(candidate);
  console.log(
    `${t} -> valid:${p?.isValid() ?? "N/A"} e164:${p?.number ?? "none"}`
  );
}
