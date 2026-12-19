import Image from "next/image";
import { ConsultationIntakeForm } from "@/components/ConsultationIntakeForm";
import { doctor } from "@/lib/site";

const expectations = [
  "Tell us what you would like to discuss",
  "Choose a callback or start a WhatsApp chat",
  "Arrange a time with our team",
];

export function ConsultationIntakeSection() {
  return (
    <section
      id="consultation"
      className="intake-section"
      aria-labelledby="intake-title"
    >
      <div className="intake-intro">
        <p className="eyebrow">Free Ayurvedic Consultation</p>
        <h1 id="intake-title">Speak with an Ayurvedic doctor.</h1>
        <p>
          Share what is bothering you, whether it is fatigue, joint pain,
          menopause-related changes or any other health concern. Our team will
          contact you to arrange a consultation.
        </p>
        <div className="doctor-row dark">
          <div className="doctor-photo">
            <Image src={doctor.image} alt={doctor.name} width={72} height={72} />
          </div>
          <div>
            <p>{doctor.name}</p>
            <small>
              {doctor.credentials} · {doctor.title}
            </small>
          </div>
        </div>
        <ol>
          {expectations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      </div>
      <div className="intake-card">
        <ConsultationIntakeForm />
      </div>
    </section>
  );
}
