interface RequiredProps {
  required: boolean;
}
export default function Required({ required }: RequiredProps) {
  return required ? (
    <span className="schema-form__required" aria-hidden="true">
      *
    </span>
  ) : null;
}
