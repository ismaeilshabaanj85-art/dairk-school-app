/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { SchoolProvider, useSchool } from './context/SchoolContext';
import { LoginScreen } from './components/LoginScreen';
import { Layout } from './components/Layout';
import { DashboardView } from './components/DashboardView';
import { UsersPermissionsView } from './components/UsersPermissionsView';
import { StudentsQrView } from './components/StudentsQrView';
import { GateScannerView } from './components/GateScannerView';
import { GradesUploaderView } from './components/GradesUploaderView';
import { ExamScheduleView } from './components/ExamScheduleView';
import { ReportCardView } from './components/ReportCardView';
import { TimetableView, HomeworkView } from './components/TimetableHomeworkView';
import { LibraryView } from './components/LibraryView';
import { BehaviorView, AnnouncementsView } from './components/BehaviorAnnouncementsView';
import { BusRoutesView } from './components/BusRoutesView';
import { MessagesView } from './components/MessagesView';
import { AccountingView } from './components/AccountingView';
import { NotificationsView } from './components/NotificationsView';
import { ClassesTeachersView } from './components/ClassesTeachersView';
import { ToastContainer } from './components/common/ToastContainer';

const SchoolRouter: React.FC = () => {
  const { currentUser, activeModule } = useSchool();

  if (!currentUser) {
    return (
      <>
        <LoginScreen />
        <ToastContainer />
      </>
    );
  }

  let view: React.ReactNode = <DashboardView />;
  switch (activeModule) {
    case 'dashboard':
      view = <DashboardView />;
      break;
    case 'classes_teachers':
      view = <ClassesTeachersView />;
      break;
    case 'users':
      view = <UsersPermissionsView />;
      break;
    case 'students_qr':
      view = <StudentsQrView />;
      break;
    case 'gate_scanner':
      view = <GateScannerView />;
      break;
    case 'grades':
      view = <GradesUploaderView />;
      break;
    case 'exam_schedule':
      view = <ExamScheduleView />;
      break;
    case 'report_card':
      view = <ReportCardView />;
      break;
    case 'timetable':
      view = <TimetableView />;
      break;
    case 'homework':
      view = <HomeworkView />;
      break;
    case 'library':
      view = <LibraryView />;
      break;
    case 'behavior':
      view = <BehaviorView />;
      break;
    case 'bus_routes':
      view = <BusRoutesView />;
      break;
    case 'announcements':
      view = <AnnouncementsView />;
      break;
    case 'messages':
      view = <MessagesView />;
      break;
    case 'accounting':
      view = <AccountingView />;
      break;
    case 'notifications':
      view = <NotificationsView />;
      break;
  }

  return (
    <Layout>
      {view}
      <ToastContainer />
    </Layout>
  );
};

export default function App() {
  return (
    <SchoolProvider>
      <SchoolRouter />
    </SchoolProvider>
  );
}
