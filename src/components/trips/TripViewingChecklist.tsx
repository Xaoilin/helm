const questions = [
  ['Before the keys', 'How much do I pay before I get the keys? Please break it down into the first rent payment, fees and refundable deposits.'],
  ['Monthly total', 'With rent, bills and fees, what is the typical monthly total in summer and in winter? Which bills are included in the rent?'],
  ['Internet', 'Is internet included? Which provider serves this flat? Is fibre available, at what speed, and what are the setup and monthly costs?'],
  ['Water and electricity', 'Who sets up and pays for water and electricity? How much are the deposit and a typical bill? Can I see a recent bill?'],
  ['Air conditioning', 'Is AC or chiller service included in the rent? If it is separate, who supplies it, what is the standing charge and how high was the peak summer bill?'],
  ['Repairs and emergencies', 'Who do I call for routine repairs or an out-of-hours emergency? Who pays for each?'],
] as const;

export default function TripViewingChecklist({ open }: { open: boolean }) {
  return (
    <details className="trip-viewing-checklist" open={open}>
      <summary>Viewing checklist</summary>
      <ul>
        {questions.map(([topic, question]) => (
          <li key={topic}><strong>{topic}</strong><p>{question}</p></li>
        ))}
      </ul>
    </details>
  );
}
