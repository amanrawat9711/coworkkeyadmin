import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashbaord";
import ProtectedRoute from "./pages/ProtectedRoute";
import Navbar from "./components/common/Navbar"; // ✅ Navbar is just a component, no Router inside


import EmployeeRecords from "./components/reports/EmployeeReport";
import EmployeeReportsPage from "./pages/Reports";
import Upload from "./pages/Upload";
import AddTime from "./pages/AddTime";
import AdminThresholdReport from "./pages/AdminThresholdReport";
import DateRangeReport from "./components/reports/DateRangeReport";
import SingleDateReport from "./components/reports/SingleDataReport";
import CsvManagement from "./pages/CsvManagement";
import AddUser from "./pages/AddUser";
import ViewUsers from "./pages/ViewUser";
import BreakReport1 from "./user/UserDashboard";
import Profile from "./user/Profile";
import Assets from "./user/Assets";
import UserReports from "./user/UserReport";
import AdminDashboard from "./incident/AdminDashboard";
import IncidentManager from "./incident/IncidentManager";
import GroupManagement from "./incident/GroupManagement";
import GroupReport from "./incident/GroupReport";
import IncidentTypeManager from "./incident/IncidentTypeManager";
import CategoryManager from "./inventory/Categorymanager";
import SubCategoryManager from "./inventory/SubCategoryManager";
import AssetManager from "./inventory/AssetManager";
import AssetAssigner from "./inventory/AssetAssigner";
import AssetReport from "./inventory/AssetReport";
import InventoryManager from "./inventory/InventoryManager";
import SerialNumberGenerator from "./inventory/SerialNumberGenerator";
import MoveOrderManager from "./inventory/MoveOrderManager";
import AssetAssignmentManager from "./inventory/AssetAssignmentManager";
import UserIncidents from "./user/UserIncidents";
import InventoryDashboard from "./inventory/InventoryDashboard";
import IncidentReport from "./user/Incidentreport";
import HRoneReport from "./components/reports/Hronereport";
import CsvReport from "./pages/CsvReport";
import IncidentReportManager from "./incident/IncidentReportManager";
import EmployeeBreakDashboard from "./components/dashboard/Trydashboard";
import OutHourReport from "./components/reports/Outhourreport";
import MoveOrderReport from "./inventory/MoveOrderReport";
import FailedRecordsReport from "./components/reports/FailedRecordsReport";
import CreateIncidentForm from "./user/CreateIncidentForm";
import SeverityManager from "./incident/SeverityManager";
import VendorManagement from "./inventory/VendorManagement";
import RGPForm from "./inventory/RGPForm";
import RGPReport from "./inventory/RGPReport";
import SerialNumberReport from "./inventory/SerialNumberReport";
import QRCodeScanner from "./inventory/QRCodeScanner";
import AMCForm from "./inventory/AMCForm";
import ExpiredAMCs from "./inventory/ExpiredAMCs";
import MergedAttendanceReport from "./components/reports/MergedAttendanceReport";
import AMCReport from "./components/reports/AmcReport";
import CreateAmc from "./inventory/CreateAmc";
import SerialNumberTracker from "./inventory/SerialNumberTracker";
import SerialNumberHistoryReport from "./inventory/SeialNumberHistoryReport";
import RolePermissionPage from "./Role/RolePermissionPage";
import ClientPage from "./Leads/ClientPage";
import LeadsPage from "./Leads/LeadPage";
import SpaceTypes from "./space_allocation/SpaceTypes";
import Spaces from "./space_allocation/Spaces";
import Bookings from "./space_allocation/Bookings";
import AllocationsPage from "./Leads/AllocationsPage";
import VacatingChecklistsPage from "./Leads/VacatingChecklistsPage";
import AgreementsPage from "./agreement/AgreementPages";
import CoworkKeysApplicationsPage from "./agreement/CoworkKeysApplicationsPage";
import BuildingManagement from "./conferenceroom/BuildingManagement";
import FloorManagement from "./conferenceroom/FloorManagement";
import RoomManagement from "./conferenceroom/RoomManagement";
import BookingManagement from "./conferenceroom/BookingManagement";
import ConferenceBookingReport from "./conferenceroom/ConferenceBookingReport";
import EmployeeForm from "./pages/Employeeform";
import DepartmentManagement from "./pages/DepatmentManagement";
import EmployeeManagement from "./pages/EmployeeManagement";
import RoleManagementPage from "./Role/RoleManagementPage";
import LeadAssignedReport from "./Leads/LeadAssignedReport";
import ProposalComponent from "./Leads/ProposalComponent";
import LeadsDashboard from "./Leads/LeadDashboard";
import MyLeads from "./Leads/Myleads";
import ProposalsReport from "./Leads/ProposalReport";
import SecurityDeposit from "./Leads/SecurityDepositReports";

function App() {
  return (
    <>
      <Routes>
        {/* Public Route */}
        <Route path="/" element={<Login />} />

        {/* Protected Route */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/dashboards"
          element={
            <ProtectedRoute>
              <EmployeeBreakDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/reports/total-reports"
          element={
            <ProtectedRoute>
              <EmployeeRecords />
            </ProtectedRoute>
          }
        />

        <Route
          path="/csvmanage"
          element={
            <ProtectedRoute>
              <CsvManagement />
            </ProtectedRoute>
          }
        />

   <Route
    path="/building"
    element={
      <ProtectedRoute>
        <BuildingManagement/>\
      </ProtectedRoute>
    }
   />


    <Route
    path="/floor"
    element={
      <ProtectedRoute>
       <FloorManagement/>
      </ProtectedRoute>
    }
   />

        
        <Route
          path="/role"
          element={
            <ProtectedRoute>
              <RolePermissionPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/addCustomer"
          element={
            <ProtectedRoute>
              <ClientPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/addLead"
          element={
            <ProtectedRoute>
              <LeadsPage />
            </ProtectedRoute>
          }
        />


        <Route
         path="/proposal"
         element={
          <ProtectedRoute>
            <ProposalComponent/>
          </ProtectedRoute>
         }
        /><Route
         path="/proposal-report"
         element={
          <ProtectedRoute>
            <ProposalsReport/>
          </ProtectedRoute>
         }
        />
        <Route
         path="/security-deposit"
         element={
          <ProtectedRoute>
            <SecurityDeposit/>
          </ProtectedRoute>
         }
        />

        <Route
          path="/space-type"
          element={
            <ProtectedRoute>
              <SpaceTypes />
            </ProtectedRoute>
          }
        />

        <Route
          path="/booking"
          element={
            <ProtectedRoute>
              <Bookings />
            </ProtectedRoute>
          }
        />

        <Route
          path="/allocation"
          element={
            <ProtectedRoute>
              <AllocationsPage />
            </ProtectedRoute>
          }
        />

        <Route
        path="/generate"
        element={
          <ProtectedRoute>
            <AgreementsPage/>
          </ProtectedRoute>
        }
        />


        <Route
        path="/application"
        element={
          <ProtectedRoute>
            <CoworkKeysApplicationsPage/>
          </ProtectedRoute>
        }
        />

        <Route
          path="/vacatinglist"
          element={
            <ProtectedRoute>
              <VacatingChecklistsPage />
            </ProtectedRoute>
          }
        />



        
        <Route
          path="/bookroom"
          element={
            <ProtectedRoute>
             <BookingManagement/>
            </ProtectedRoute>
          }
        />


         
        <Route
          path="/viewrole"
          element={
            <ProtectedRoute>
            <RoleManagementPage/>
            </ProtectedRoute>
          }
        />


           <Route
          path="/bookreport"
          element={
            <ProtectedRoute>
             <ConferenceBookingReport/>
            </ProtectedRoute>
          }
        />


        <Route
          path="/space-create"
          element={
            <ProtectedRoute>
              <Spaces />
            </ProtectedRoute>
          }
        />

        
        <Route
          path="/room"
          element={
            <ProtectedRoute>
              <RoomManagement/>
            </ProtectedRoute>
          }
        />

        <Route
          path="/reports/out-hour-reports"
          element={
            <ProtectedRoute>
              <OutHourReport />
            </ProtectedRoute>
          }
        />

        <Route
          path="/reports/date-report"
          element={
            <ProtectedRoute>
              <DateRangeReport />
            </ProtectedRoute>
          }
        />

        <Route
          path="/reports/failed-report"
          element={
            <ProtectedRoute>
              <FailedRecordsReport />
            </ProtectedRoute>
          }
        />

        <Route
          path="/addUser"
          element={
            <ProtectedRoute>
              <AddUser />
            </ProtectedRoute>
          }
        />

        <Route
          path="/userDashboard"
          element={
            <ProtectedRoute>
              <BreakReport1 />
            </ProtectedRoute>
          }
        />

        <Route
          path="/amc-create"
          element={
            <ProtectedRoute>
              <CreateAmc />
            </ProtectedRoute>
          }
        />

        <Route
          path="/amcReport"
          element={
            <ProtectedRoute>
              <AMCReport />
            </ProtectedRoute>
          }
        />

        <Route
          path="/userassets"
          element={
            <ProtectedRoute>
              <Assets />
            </ProtectedRoute>
          }
        />

        <Route
          path="/severities"
          element={
            <ProtectedRoute>
              <SeverityManager />
            </ProtectedRoute>
          }
        />

        <Route
          path="/create-incident"
          element={
            <ProtectedRoute>
              <CreateIncidentForm />
            </ProtectedRoute>
          }
        />

        <Route
          path="/moveorder"
          element={
            <ProtectedRoute>
              <MoveOrderManager />
            </ProtectedRoute>
          }
        />

        <Route
          path="/moveorder-report"
          element={
            <ProtectedRoute>
              <MoveOrderReport />
            </ProtectedRoute>
          }
        />

        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />

        <Route
          path="/userReport"
          element={
            <ProtectedRoute>
              <UserReports />
            </ProtectedRoute>
          }
        />

        <Route
          path="/incident"
          element={
            <ProtectedRoute>
              <IncidentManager />
            </ProtectedRoute>
          }
        />

        <Route
          path="/csv-report/:fileName"
          element={
            <ProtectedRoute>
              <CsvReport />
            </ProtectedRoute>
          }
        />

        <Route
          path="/assigned-incident"
          element={
            <ProtectedRoute>
              <UserIncidents />
            </ProtectedRoute>
          }
        />

        <Route
          path="/groups"
          element={
            <ProtectedRoute>
              <GroupManagement />
            </ProtectedRoute>
          }
        />

        <Route
          path="/amc"
          element={
            <ProtectedRoute>
              <ExpiredAMCs />
            </ProtectedRoute>
          }
        />

        <Route
          path="/reports/merged-report"
          element={
            <ProtectedRoute>
              <MergedAttendanceReport />
            </ProtectedRoute>
          }
        />

        <Route
          path="/incident-dashboard"
          element={
            <ProtectedRoute>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/assign-group"
          element={
            <ProtectedRoute>
              <GroupReport />
            </ProtectedRoute>
          }
        />

        <Route
          path="/incident-type"
          element={
            <ProtectedRoute>
              <IncidentTypeManager />
            </ProtectedRoute>
          }
        />

        <Route
          path="/Inventory-dashboard"
          element={
            <ProtectedRoute>
              <InventoryDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/Inicdent-report"
          element={
            <ProtectedRoute>
              <IncidentReport />
            </ProtectedRoute>
          }
        />

        <Route
          path="/serial-report"
          element={
            <ProtectedRoute>
              <SerialNumberReport />
            </ProtectedRoute>
          }
        />

        <Route
          path="/qr-scanner"
          element={
            <ProtectedRoute>
              <QRCodeScanner />
            </ProtectedRoute>
          }
        />

        <Route
          path="/Incidents"
          element={
            <ProtectedRoute>
              <IncidentReportManager />
            </ProtectedRoute>
          }
        />

        <Route
          path="/reports/Hrone-reports"
          element={
            <ProtectedRoute>
              <HRoneReport />
            </ProtectedRoute>
          }
        />

        <Route
          path="/serialHistory"
          element={
            <ProtectedRoute>
              <SerialNumberHistoryReport />
            </ProtectedRoute>
          }
        />

        <Route
          path="/add-category"
          element={
            <ProtectedRoute>
              <CategoryManager />
            </ProtectedRoute>
          }
        />

        <Route
          path="/assetreport"
          element={
            <ProtectedRoute>
              <AssetReport />
            </ProtectedRoute>
          }
        />


        <Route
        path='/leads-dashboard'
        element ={
          <ProtectedRoute>
            <LeadsDashboard/>
          </ProtectedRoute>
        }
        />

        <Route
          path="/sub-category"
          element={
            <ProtectedRoute>
              <SubCategoryManager />
            </ProtectedRoute>
          }
        />

        <Route
          path="/item-master"
          element={
            <ProtectedRoute>
              <AssetManager />
            </ProtectedRoute>
          }
        />

        <Route
          path="/Returnable-Gate-pass"
          element={
            <ProtectedRoute>
              <RGPForm />
            </ProtectedRoute>
          }
        />

        <Route
          path="/Returnable-Gate-pass-report"
          element={
            <ProtectedRoute>
              <RGPReport />
            </ProtectedRoute>
          }
        />

        <Route
          path="/inventory"
          element={
            <ProtectedRoute>
              <InventoryManager />
            </ProtectedRoute>
          }
        />

        <Route
          path="/miscellaneous"
          element={
            <ProtectedRoute>
              <SerialNumberGenerator />
            </ProtectedRoute>
          }
        />


        <Route
          path="/leadReport"
          element={
            <ProtectedRoute>
               <LeadAssignedReport/>
            </ProtectedRoute>
          }
        />


         <Route
          path="/addEmployee"
          element={
            <ProtectedRoute>
               <EmployeeForm/>
            </ProtectedRoute>
          }
        />


         <Route
          path="/addDepartment"
          element={
            <ProtectedRoute>
               <DepartmentManagement/>
            </ProtectedRoute>
          }
        />

          <Route
          path="/viewEmployee"
          element={
            <ProtectedRoute>
               <EmployeeManagement/>
            </ProtectedRoute>
          }
        />

    

        <Route
          path="/assign-item"
          element={
            <ProtectedRoute>
              <AssetAssigner />
            </ProtectedRoute>
          }
        />


        <Route
        path="user-lead"
        element={
          <ProtectedRoute>
            
          <MyLeads/>
          </ProtectedRoute>
        }
        />

        <Route
          path="/getserialtrack"
          element={
            <ProtectedRoute>
              <SerialNumberTracker />
            </ProtectedRoute>
          }
        />

        <Route
          path="/viewUser"
          element={
            <ProtectedRoute>
              <ViewUsers />
            </ProtectedRoute>
          }
        />

        <Route
          path="/createvendor"
          element={
            <ProtectedRoute>
              <VendorManagement />
            </ProtectedRoute>
          }
        />

        <Route
          path="/reports/particular-report"
          element={
            <ProtectedRoute>
              <SingleDateReport />
            </ProtectedRoute>
          }
        />

        <Route
          path="/add-time"
          element={
            <ProtectedRoute>
              <AddTime />
            </ProtectedRoute>
          }
        />

        <Route
          path="/assign-report"
          element={
            <ProtectedRoute>
              <AssetAssignmentManager />
            </ProtectedRoute>
          }
        />

        <Route
          path="/update-time"
          element={
            <ProtectedRoute>
              <AdminThresholdReport />
            </ProtectedRoute>
          }
        />

        <Route
          path="/upload"
          element={
            <ProtectedRoute>
              <Upload />
            </ProtectedRoute>
          }
        />

        <Route
          path="/reports/Daily-reports"
          element={
            <ProtectedRoute>
              <EmployeeReportsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/reports/employee-reports"
          element={
            <ProtectedRoute>
              <EmployeeRecords />
            </ProtectedRoute>
          }
        />
      </Routes>
    </>
  );
}

export default App;
