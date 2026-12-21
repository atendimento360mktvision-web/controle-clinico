"use client";

import { useState, type Ref } from "react";

/** Campo de arquivo no visual do sistema, em português, no lugar do botão nativo do navegador. */
export function FileInput({
  name,
  accept,
  label = "Escolher arquivo",
  testId,
  ref,
  onChange,
}: {
  name: string;
  accept?: string;
  label?: string;
  testId?: string;
  ref?: Ref<HTMLInputElement>;
  onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  const [fileName, setFileName] = useState("");
  return (
    <label className="co-file">
      <input
        ref={ref}
        type="file"
        name={name}
        accept={accept}
        data-testid={testId}
        onChange={(event) => {
          setFileName(event.target.files?.[0]?.name ?? "");
          onChange?.(event);
        }}
      />
      <span className="co-file-btn"><span className="ms">upload</span>{label}</span>
      <span className="co-file-name">{fileName || "Nenhum arquivo escolhido"}</span>
    </label>
  );
}
