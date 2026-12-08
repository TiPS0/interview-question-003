import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/approval/approval-page.component').then((m) => m.ApprovalPageComponent),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
