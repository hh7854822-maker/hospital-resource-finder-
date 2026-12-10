import { describe, it, expect } from 'vitest';
import { detectSpecialtiesFromText } from '../src/utils/specialtyDetector.js';

const SAMPLE_SNIPPETS = [
  {
    id: 1,
    desc: 'Letterhead with MD Cardiology',
    text: 'Heart Care Clinic\nDr. Sample Consultant, MD Cardiology\nRx: Tab Atorvastatin 10mg',
    expectedTop: 'Cardiology',
    expectedConf: 'High',
  },
  {
    id: 2,
    desc: 'Qualification line with MS Orthopaedics',
    text: 'Bone & Spine Center\nDr. A. Demo, MS Orthopaedics\nAdvice: Knee X-ray',
    expectedTop: 'Orthopaedics',
    expectedConf: 'High',
  },
  {
    id: 3,
    desc: 'Paediatrician header match',
    text: 'Child Care OPD\nDr. B. Demo, Paediatrician (DCH)\nComplaint: child fever',
    expectedTop: 'Paediatrics',
    expectedConf: 'High',
  },
  {
    id: 4,
    desc: 'MD Dermatology header',
    text: 'Dr. C. Demo, MD Dermatology\nSkin & Hair Clinic\nComplaint: eczema on forearm',
    expectedTop: 'Dermatology',
    expectedConf: 'High',
  },
  {
    id: 5,
    desc: 'MS ENT header',
    text: 'Dr. D. Demo, MS ENT\nComplaint: chronic sinusitis and ear pain',
    expectedTop: 'ENT',
    expectedConf: 'High',
  },
  {
    id: 6,
    desc: 'Ophthalmology keyword match (cataract & blurry vision)',
    text: 'Outpatient Slip\nChief complaint: blurry vision and suspected cataract in left eye',
    expectedTop: 'Ophthalmology',
    expectedConf: 'Medium',
  },
  {
    id: 7,
    desc: 'Gynaecology & Obstetrics keyword match (PCOS / antenatal)',
    text: 'Outpatient Consultation\nAntenatal checkup, PCOS follow-up, ultrasound pelvis advised',
    expectedTop: 'Gynaecology & Obstetrics',
    expectedConf: 'Medium',
  },
  {
    id: 8,
    desc: 'Neurology keyword match (migraine)',
    text: 'OPD Notes\nHistory of recurrent severe migraine with aura; follow up in 2 weeks',
    expectedTop: 'Neurology',
    expectedConf: 'Medium',
  },
  {
    id: 9,
    desc: 'Gastroenterology keyword match (gastritis & GERD)',
    text: 'Clinical Note\nComplaint: chronic acid reflux, GERD and gastritis symptoms',
    expectedTop: 'Gastroenterology',
    expectedConf: 'Medium',
  },
  {
    id: 10,
    desc: 'Pulmonology keyword match (asthma & wheezing)',
    text: 'OPD Slip\nAsthma exacerbation with wheezing; spirometry scheduled',
    expectedTop: 'Pulmonology',
    expectedConf: 'Medium',
  },
  {
    id: 11,
    desc: 'Endocrinology medicine match (metformin & levothyroxine)',
    text: 'Follow-up Rx\n1. Metformin 500mg\n2. Levothyroxine 50mcg',
    expectedTop: 'Endocrinology',
    expectedConf: 'Low-Medium',
  },
  {
    id: 12,
    desc: 'Urology medicine match (tamsulosin)',
    text: 'Prescription\n1. Tab Tamsulosin 0.4mg HS\nReview after 1 month',
    expectedTop: 'Urology',
    expectedConf: 'Low-Medium',
  },
  {
    id: 13,
    desc: 'Psychiatry medicine match (sertraline)',
    text: 'Outpatient Slip\nTab Sertraline 50mg OD\nFollow-up review',
    expectedTop: 'Psychiatry',
    expectedConf: 'Low-Medium',
  },
  {
    id: 14,
    desc: 'Dentistry keyword match (root canal & toothache)',
    text: 'Clinic Slip\nSevere toothache in lower molar; advised root canal evaluation',
    expectedTop: 'Dentistry',
    expectedConf: 'Medium',
  },
  {
    id: 15,
    desc: 'Nephrology keyword match (CKD & proteinuria)',
    text: 'Referral Slip\nCKD Stage 4, chronic kidney follow-up, proteinuria noted',
    expectedTop: 'Nephrology',
    expectedConf: 'Medium',
  },
  {
    id: 16,
    desc: 'Unrecognized / vague text returns empty candidates and defaults to General Medicine',
    text: 'Follow up next Tuesday morning at 10 am with previous file.',
    expectedTop: null,
    expectedConf: null,
  },
];

describe('Deterministic Specialty Detector (16 Synthetic Snippets)', () => {
  for (const sample of SAMPLE_SNIPPETS) {
    it(`Snippet #${sample.id}: ${sample.desc}`, () => {
      const res = detectSpecialtiesFromText(sample.text);
      expect(res.defaultSpecialty).toBe('General Medicine');
      expect(res.candidates.length).toBeLessThanOrEqual(3);

      if (sample.expectedTop === null) {
        expect(res.candidates).toHaveLength(0);
      } else {
        expect(res.candidates.length).toBeGreaterThanOrEqual(1);
        expect(res.candidates[0].specialty).toBe(sample.expectedTop);
        expect(res.candidates[0].confidence).toBe(sample.expectedConf);
        expect(res.candidates[0].reason.length).toBeGreaterThan(5);
      }
    });
  }

  it('Priority order prefers printed header specialty over complaint/medicine keywords', () => {
    const res = detectSpecialtiesFromText(
      'Dr. Sample, MD Pulmonology\nComplaint: mild fever\nRx: Paracetamol 500mg'
    );
    expect(res.candidates[0].specialty).toBe('Pulmonology');
    expect(res.candidates[0].confidence).toBe('High');
  });
});
