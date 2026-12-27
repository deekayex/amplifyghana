import ScrollToTopOnMount from "../../../components/ScrollToTop";
import SubmissionsPolicyContent from "../../../components/policy/SubmissionsPolicyContent";
import "./Policy.css";

export const metadata = {
  title: "Submissions Terms & Privacy Policy | Amplify Ghana",
};

function SubmissionsPolicy() {
  return (
    <section className="policy-container" id="submissions-policy">
      <ScrollToTopOnMount />
      <div className="policy-content">
        <SubmissionsPolicyContent />
      </div>
    </section>
  );
}

export default SubmissionsPolicy;
