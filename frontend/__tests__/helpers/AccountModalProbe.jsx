import { PfpContext } from "@/PfpContext";
import AccountModal from "@/components/UserMenu/AccountModal";

// Nur für Tests (UP-01a F5): Der Konto-Dialog liest das Profilbild aus dem
// PfpContext, den in der App PfpProvider bereitstellt.
export default function AccountModalProbe(props) {
  return (
    <PfpContext.Provider value={{ pfp: null, setPfp() {} }}>
      <AccountModal {...props} />
    </PfpContext.Provider>
  );
}
