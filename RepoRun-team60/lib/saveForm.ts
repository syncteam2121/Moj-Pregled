// Keep the patient's text when an appointment, AI report and photo are removed.
export const saveFormSQL = `INSERT OR IGNORE INTO SavedForm
(visit, patientId, doctor, clinic, city, slot, submitted, archived, symptoms, drugs, details)
SELECT a.id,a.patientId,d.name,d.clinic,d.city,a.slot,a.consent,a.archived,q.symptoms,q.drugs,q.details
FROM Appointment a JOIN Doctor d ON d.id=a.doctorId JOIN Questionnaire q ON q.appointmentId=a.id`;
