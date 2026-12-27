"use client";
import React, { useState } from "react";
import Link from "next/link";
import BasicForm from "../../components/forms/Form";
import "./Submissions.css";
import ScrollToTopOnMount from "../../components/ScrollToTop";
import Modal from "../../components/Modal";
import SubmissionsPolicyContent from "../../components/policy/SubmissionsPolicyContent";
// import { Helmet } from "react-helmet";

function Submissions() {
  const [isPolicyOpen, setIsPolicyOpen] = useState(false);

  const handleSubmit = async () => {
    // Form submission logic here
  };

  const openPolicyModal = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    setIsPolicyOpen(true);
  };

  return (
    <section className="submissions-container" id="submissions">
      {/* <Helmet>
        <title>Submissions | Amplify Ghana</title>
        <meta
          property="og:image"
          content="https://ucarecdn.com/04cd01ca-f483-421d-acad-b64ab26cd7f1/sharelogo.png"
        />
        <meta
          name="description"
          content="Amplify Ghana is an Online Creative’s Promotion and Public Relations Agency Founded in 2020. Our Primary Mission is to Elevate Creatives Throughout Africa, With a Special Focus on Ghana, As that is Where We are Headquartered."
        />
        <link rel="canonical" href="/submissions"></link>
      </Helmet> */}
      <ScrollToTopOnMount />
      <div className="space" />
      <div className="forms-container">
        <h2 className="form-header-text">Reach out to us</h2>
        <div className="form-container">
          <BasicForm onSubmit={handleSubmit} />
        </div>
        <p className="submissions-policy-note">
          By submitting, you agree to our{" "}
          <Link href="/submissions/policy" onClick={openPolicyModal}>
            Submissions Terms &amp; Privacy Policy
          </Link>
        </p>
      </div>
      <Modal isOpen={isPolicyOpen} onClose={() => setIsPolicyOpen(false)}>
        <div className="policy-content">
          <SubmissionsPolicyContent />
        </div>
      </Modal>
    </section>
  );
}

export default Submissions;
