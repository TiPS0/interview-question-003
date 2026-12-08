import { Routes } from '@angular/router';
import { ApprovalPageComponent } from './pages/approval/approval-page.component';

export const routes: Routes = [
  {
    path: '',
    component: ApprovalPageComponent,
  },
  {
    path: '**',
    redirectTo: '',
  },
];
