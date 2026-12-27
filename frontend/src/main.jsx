import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
  createBrowserRouter,
  RouterProvider,
  Navigate,
} from "react-router-dom";
import { Provider } from "react-redux";
import { store } from "./app/store.js";
import { UserProvider } from "./Context/UserContext.jsx";
import { MediaProvider } from "./Context/MediaContext.jsx";
import { MediaReviewsProvider } from "./Context/MediaReviewsContext.jsx";
import { NewsProvider } from "./features/news/NewsContext.jsx";
import { NewsCommentsProvider } from "./features/news/NewsCommentsContext.jsx";
import { EventProvider } from "./features/events/EventContext.jsx";
import { FranchiseProvider } from "./Context/FranchiseContext.jsx";
import { DiscoverProvider } from "./features/discover/DiscoverContext.jsx";
import { WatchListProvider } from "./Context/WatchListContext.jsx";
import { CollectionProvider } from "./features/collections/CollectionContext.jsx";
import { ClubProvider } from "./Context/ClubContext.jsx";
import { NotificationProvider } from "./Context/NotificationContext.jsx";
import { LocationProvider } from "./Context/LocationContext.jsx";
import { InterestedProvider } from "./Context/InterestedContext.jsx";

import Home from "./features/home/Home.jsx";
import Protected from "./app/Protected.jsx";
import AuthPage from "./Login_Signup/AuthPage/AuthPage.jsx";
import MediaDetials from "./features/media-details/MovieDetails.jsx";
import Explore_Interface from "./Components/Explore/Explore_Interface/Interface.jsx";
import Explore from "./Components/Explore/Explore/Explore.jsx";
import FranchiseList from "./Components/Explore/Franchise/FranchiseList.jsx";
import FranchiseDetails from "./Components/Explore/Franchise/FranchiseDetails.jsx";
import FranchiseAdminPanel from "./Components/Explore/Franchise/FranchiseAdminPanel.jsx";
import WatchList from "./features/watchlist/WatchList.jsx";
import Collections from "./features/collections/Collections.jsx";
import CollectionDetails from "./features/collections/CollectionDetails.jsx";
import Profile from "./Components/Profile/Profile.jsx";
import Clubs from "./features/clubs/Clubs.jsx";
import ClubDetails from "./features/clubs/ClubDetails.jsx";
import Settings from "./Components/Settings/Settings.jsx";
import Main_Page from "./features/news/MainPage.jsx";
import Detail from "./features/news/news-events-details/Detail.jsx";
import Discover from "./features/discover/Discover.jsx";
import EventsPage from "./features/events/EventsPage.jsx";
import App from "./App.jsx";
import "./index.css";
import ErrorBoundary from "./Components/ErrorBoundary/ErrorBoundary.jsx";

const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
    errorElement: (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#0f0f0f",
          color: "#fff",
          textAlign: "center",
          padding: "20px",
        }}
      >
        <h2
          style={{ fontSize: "2rem", marginBottom: "12px", color: "#e50914" }}
        >
          Something went wrong
        </h2>
        <p style={{ color: "#aaa", marginBottom: "24px", maxWidth: "480px" }}>
          An unexpected error occurred while loading this page. You can return
          to the home screen or try reloading.
        </p>
        <button
          onClick={() => (window.location.href = "/home")}
          style={{
            padding: "12px 28px",
            background: "#e50914",
            color: "#fff",
            border: "none",
            borderRadius: "10px",
            fontSize: "1rem",
            fontWeight: "600",
            cursor: "pointer",
          }}
        >
          Return to Home
        </button>
      </div>
    ),
    children: [
      { index: true, element: <Navigate to="/home" /> },

      { path: "authpage", element: <AuthPage /> },

      {
        path: "home",
        element: (
          <Protected>
            <Home />
          </Protected>
        ),
      },
      {
        path: "/media/:type/:id",
        element: (
          <Protected>
            <MediaDetials />
          </Protected>
        ),
      },
      {
        path: "interface",
        element: (
          <Protected>
            <Explore_Interface />
          </Protected>
        ),
      },
      {
        path: "discover",
        element: (
          <Protected>
            <Discover />
          </Protected>
        ),
      },
      {
        path: "/watchlist",
        element: (
          <Protected>
            <WatchList />
          </Protected>
        ),
      },
      {
        path: "/explore/franchise",
        element: (
          <Protected>
            <FranchiseList />
          </Protected>
        ),
      },
      {
        path: "/explore/franchise/admin",
        element: (
          <Protected>
            <FranchiseAdminPanel />
          </Protected>
        ),
      },
      {
        path: "/explore/franchise/:slug",
        element: (
          <Protected>
            <FranchiseDetails />
          </Protected>
        ),
      },
      {
        path: "/explore/:category",
        element: (
          <Protected>
            <Explore />
          </Protected>
        ),
      },
      {
        path: "/:type/:id",
        element: (
          <Protected>
            <Explore />
          </Protected>
        ),
      },
      {
        path: "/insider",
        element: (
          <Protected>
            <Main_Page />
          </Protected>
        ),
      },
      {
        path: "/news/:articleId",
        element: (
          <Protected>
            <Detail />
          </Protected>
        ),
      },
      {
        path: "/events",
        element: (
          <Protected>
            <EventsPage />
          </Protected>
        ),
      },
      {
        path: "/collections",
        element: (
          <Protected>
            <Collections />
          </Protected>
        ),
      },
      {
        path: "/collections/:identifier",
        element: (
          <Protected>
            <CollectionDetails />
          </Protected>
        ),
      },
      {
        path: "/collections/slug/:slug",
        element: (
          <Protected>
            <CollectionDetails />
          </Protected>
        ),
      },
      // Profile routes
      {
        path: "/profile",
        element: (
          <Protected>
            <Profile />
          </Protected>
        ),
      },
      {
        path: "/profile/:username",
        element: (
          <Protected>
            <Profile />
          </Protected>
        ),
      },
      // Community & Clubs routes
      {
        path: "/community",
        element: (
          <Protected>
            <Clubs />
          </Protected>
        ),
      },
      {
        path: "/clubs",
        element: (
          <Protected>
            <Clubs />
          </Protected>
        ),
      },
      {
        path: "/clubs/:slug",
        element: (
          <Protected>
            <ClubDetails />
          </Protected>
        ),
      },
      // Settings route
      {
        path: "/settings",
        element: (
          <Protected>
            <Settings />
          </Protected>
        ),
      },
    ],
  },
]);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Provider store={store}>
      <UserProvider>
        <ErrorBoundary>
          <NewsProvider>
            <EventProvider>
              <NewsCommentsProvider>
                <MediaProvider>
                  <MediaReviewsProvider>
                    <FranchiseProvider>
                      <DiscoverProvider>
                        <WatchListProvider>
                          <CollectionProvider>
                            <ClubProvider>
                              <NotificationProvider>
                                <LocationProvider>
                                  <InterestedProvider>
                                    <RouterProvider router={router} />
                                  </InterestedProvider>
                                </LocationProvider>
                              </NotificationProvider>
                            </ClubProvider>
                          </CollectionProvider>
                        </WatchListProvider>
                      </DiscoverProvider>
                    </FranchiseProvider>
                  </MediaReviewsProvider>
                </MediaProvider>
              </NewsCommentsProvider>
            </EventProvider>
          </NewsProvider>
        </ErrorBoundary>
      </UserProvider>
    </Provider>
  </StrictMode>,
);
