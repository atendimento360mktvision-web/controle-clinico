import { ORIGINS, ORIGIN_LABEL } from "@/lib/constants";
import { Field, controlClass } from "./fields";

export function PatientFields({
  patient,
  short = false,
  insurances,
}: {
  short?: boolean;
  insurances?: string[];
  patient?: {
    id: string;
    fullName: string;
    cpf: string | null;
    birthDate: string | null;
    phone: string | null;
    phoneOwner?: string | null;
    email: string | null;
    sex: string | null;
    origin: string | null;
    originDetail: string | null;
    guardianName: string | null;
    guardianPhone: string | null;
    city: string | null;
    notes: string | null;
    lgpdConsent: boolean;
    insurance?: string | null;
  };
}) {
  if (short) {
    return (
      <div className="grid gap-3 md:grid-cols-2" data-testid="patient-form">
        <div className="grid gap-3">
          <Field label="Nome completo"><input name="fullName" required className={controlClass} /></Field>
          <Field label="Nome Social"><input name="socialName" className={controlClass} /></Field>
          <Field label="Apelido"><input name="nickname" className={controlClass} /></Field>
        </div>
        <div className="grid gap-3">
          <Field label="Sexo">
            <select name="sex" defaultValue="" className={controlClass}>
              <option value="">Não informado</option>
              <option value="feminino">Feminino</option>
              <option value="masculino">Masculino</option>
              <option value="outro">Outro</option>
            </select>
          </Field>
          <Field label="Data de Nascimento"><input name="birthDate" required placeholder="dd/mm/aaaa" className={controlClass} /></Field>
          <Field label="CPF"><input name="cpf" required inputMode="numeric" className={controlClass} /></Field>
          <Field label="Celular"><input name="phone" required inputMode="tel" autoComplete="tel" placeholder="DDD e celular com 11 dígitos" className={controlClass} /></Field>
        </div>
      </div>
    );
  }
  return (
    <div className="grid gap-3 md:grid-cols-2" data-testid="patient-form">
      {patient ? <input type="hidden" name="id" value={patient.id} /> : null}
      <Field label="Nome completo">
        <input name="fullName" required defaultValue={patient?.fullName} className={controlClass} />
      </Field>
      <Field label="CPF">
        <input name="cpf" required defaultValue={patient?.cpf ?? ""} inputMode="numeric" className={controlClass} />
      </Field>
      <Field label="Nascimento">
        <input name="birthDate" required placeholder="dd/mm/aaaa" defaultValue={patient?.birthDate ? patient.birthDate.split("-").reverse().join("/") : ""} className={controlClass} />
      </Field>
      <Field label="Sexo">
        <select name="sex" defaultValue={patient?.sex ?? ""} className={controlClass}>
          <option value="">Não informado</option>
          <option value="feminino">Feminino</option>
          <option value="masculino">Masculino</option>
          <option value="outro">Outro</option>
        </select>
      </Field>
      {(
        <>
      <Field label="Telefone do paciente">
        <input name="phone" required defaultValue={patient?.phone ?? ""} className={controlClass} placeholder="DDD e celular com 11 dígitos" />
      </Field>
      <Field label="De quem é este telefone">
        <select name="phoneOwner" defaultValue={patient?.phoneOwner ?? "paciente"} className={controlClass}>
          <option value="paciente">Do paciente</option>
          <option value="familiar">De um familiar</option>
        </select>
      </Field>
      <Field label="E-mail">
        <input name="email" type="email" defaultValue={patient?.email ?? ""} className={controlClass} />
      </Field>
      <Field label="Origem">
        <select name="origin" required defaultValue={patient?.origin ?? ""} className={controlClass}>
          <option value="">Selecione</option>
          {ORIGINS.map((origin) => (
            <option key={origin} value={origin}>{ORIGIN_LABEL[origin]}</option>
          ))}
        </select>
      </Field>
      {insurances ? (
        <Field label="Convênio">
          <select name="insurance" defaultValue={patient?.insurance || "Particular"} data-testid="paciente-convenio" className={controlClass}>
            <option value="Particular">Particular</option>
            {insurances.map((name) => <option key={name} value={name}>{name}</option>)}
            {patient?.insurance && patient.insurance !== "Particular" && !insurances.includes(patient.insurance) ? <option value={patient.insurance}>{patient.insurance}</option> : null}
          </select>
        </Field>
      ) : null}
      <Field label="Detalhe da origem">
        <input name="originDetail" defaultValue={patient?.originDetail ?? ""} className={controlClass} />
      </Field>
      <Field label="Responsável, se menor">
        <input name="guardianName" defaultValue={patient?.guardianName ?? ""} className={controlClass} />
      </Field>
      <Field label="Telefone do responsável">
        <input name="guardianPhone" defaultValue={patient?.guardianPhone ?? ""} className={controlClass} />
      </Field>
      <Field label="Cidade">
        <input name="city" defaultValue={patient?.city ?? ""} className={controlClass} />
      </Field>
      <label className="flex items-center gap-2 text-sm md:col-span-2">
        <input name="lgpdConsent" type="checkbox" defaultChecked={patient?.lgpdConsent ?? false} />
        Paciente autoriza o uso dos dados para o atendimento.
      </label>
      <Field label="Observações">
        <textarea name="notes" defaultValue={patient?.notes ?? ""} className={`${controlClass} h-20 py-2`} />
      </Field>
        </>
      )}
    </div>
  );
}
