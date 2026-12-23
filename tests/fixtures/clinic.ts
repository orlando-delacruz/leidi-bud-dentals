export interface DemoClinicFixture {
  branches: Array<{ id: string; name: string; timeZone: string }>;
  services: Array<{ id: string; nameEn: string; nameTl: string }>;
  recipients: Array<{
    id: string;
    branchId: string;
    name: string;
    phone: string | null;
    email: string | null;
    status: 'pending' | 'confirmed';
  }>;
}

export const demoClinic: DemoClinicFixture = {
  branches: [
    { id: 'f1000000-0000-4000-8000-000000000001', name: 'Demo Branch A', timeZone: 'Asia/Manila' },
    { id: 'f1000000-0000-4000-8000-000000000002', name: 'Demo Branch B', timeZone: 'Asia/Manila' }
  ],
  services: [
    {
      id: 'f1000000-0000-4000-8000-000000000003',
      nameEn: 'Demo Cleaning',
      nameTl: 'Demo Cleaning'
    },
    {
      id: 'f1000000-0000-4000-8000-000000000004',
      nameEn: 'Demo Checkup',
      nameTl: 'Demo Checkup'
    }
  ],
  recipients: [
    {
      id: 'f2000000-0000-4000-8000-000000000001',
      branchId: 'f1000000-0000-4000-8000-000000000001',
      name: 'Demo Pending Patient',
      phone: '+639000001001',
      email: 'demo-pending@example.test',
      status: 'pending'
    },
    {
      id: 'f2000000-0000-4000-8000-000000000002',
      branchId: 'f1000000-0000-4000-8000-000000000001',
      name: 'Demo Confirmed Patient',
      phone: '+639000001002',
      email: null,
      status: 'confirmed'
    },
    {
      id: 'f2000000-0000-4000-8000-000000000003',
      branchId: 'f1000000-0000-4000-8000-000000000002',
      name: 'Demo Email Patient',
      phone: null,
      email: 'demo-email@example.test',
      status: 'confirmed'
    },
    {
      id: 'f2000000-0000-4000-8000-000000000004',
      branchId: 'f1000000-0000-4000-8000-000000000002',
      name: 'Demo Phone Patient',
      phone: '+639000001003',
      email: null,
      status: 'confirmed'
    }
  ]
};
