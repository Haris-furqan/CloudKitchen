/* PLACEHOLDER: Ashir replaces this file with AddressPicker. */
import { useEffect } from "react";
import Card from "./ui/Card";

export default function AddressPicker({ value, onChange }) {
  useEffect(() => {
    if (!value?.lat || !value?.lng) onChange?.({ lat: 33.6844, lng: 73.0479 });
  }, [value, onChange]);
  return <Card className="text-sm text-neutral-600">Map pin: Islamabad ({value?.lat ?? 33.6844}, {value?.lng ?? 73.0479})</Card>;
}
