# CourseFlow

CGS 4352 Project

## Setup

```bash
cd my-app
npm install
npx expo start --tunnel
```
# CourseFlow

**CourseFlow** is a mobile application prototype designed to help university professors discover, evaluate, and organize supplemental materials for their courses. Built with **React Native**, **Expo**, and **TypeScript**, the app enables educators to browse news articles, research papers, and interviews, read concise summaries, and categorize relevant resources into course-specific folders.

---
## APK
https://expo.dev/accounts/harshptll/projects/my-app/builds/622ed1b4-f594-4a31-8dc4-64d10aba24d2
##  Tech Stack

* **Framework:** React Native & Expo
* **Language:** TypeScript
* **Repository:** [CourseFlow on GitHub](https://github.com/harshptl05/CourseFlow)
* **Authentication:** None required

---

## 📋 Prerequisites & System Requirements

Before running the project, ensure you have the following set up:

* **Computer:** Connected to the internet with **Node.js** and **npm** installed.
* **Mobile Device:** An iOS or Android smartphone with the **Expo Go** app installed (compatible with the project's Expo SDK version).
* **Network:** Both your computer and smartphone must be connected to the **same Wi-Fi network**.

---

##  Installation & Setup

1. **Clone the repository**
   Clone or download the project from GitHub:
   ```bash
   git clone [https://github.com/harshptl05/CourseFlow.git](https://github.com/harshptl05/CourseFlow.git)
   ```

2. **Open the project**
   Open the cloned repository folder in **Visual Studio Code** (or your preferred IDE).

3. **Install dependencies**
   Open a terminal, navigate into the `my-app` directory, and install the required packages:
   ```bash
   cd my-app
   npm install
   ```

4. **Start the Expo development server**
   Run the following command to launch the server:
   ```bash
   npx expo start --web
   ```
   > **Windows PowerShell Note:** If execution policies block `npx`, run the command using:
   > ```bash
   > npx.cmd expo start --web
   > ```

5. **Launch on your mobile device**
   * Wait for the QR code to render in your terminal.
   * **iOS:** Open the built-in **Camera** app and scan the QR code, then tap the prompt to open in Expo Go.
   * **Android:** Open the **Expo Go** app directly and scan the QR code.
   * Wait for the CourseFlow bundle to build and load on your device.

---

##  Key Features

* **Smart Search:** Search for articles and courses using course titles, keywords, and relevant topics.
* **Advanced Filtering & Sorting:** Narrow down or sort content by course, publisher, and resource type (*Research Papers*, *News*, and *Interviews*).
* **Course-Specific Home Feed:** Filter the main feed to display materials tailored to a specific class based on topic relevance.
* **Resource Curation:** Bookmark/unsave articles for later review and assign saved items directly into dedicated course folders.
* **Customizable Preferences:** Manage user profile settings, content interests, and daily brief notification schedules.

---

##  Core User Workflows (Testing Guide)

Use the following task flows to test and explore the prototype's primary functionality:

### Task 1: Search and Save Relevant Resources
* **Scenario:** A professor wants to find and bookmark relevant reading materials for upcoming lectures.
* **Steps:**
  1. Open the **Search** tool and query a relevant topic or keyword.
  2. Apply filters (**Course**, **Publisher**, or **Resource Type**) to refine the results.
  3. Review the descriptions to identify the most useful resource.
  4. **Save** the resource for later.
* **Goal:** Verify search, filtering, and bookmarking functionality.

### Task 2: Organize a Resource into a Course Folder
* **Scenario:** A professor wants to assign a saved resource to a specific class and verify it was filed properly.
* **Steps:**
  1. Navigate to the **Saved Resources** view.
  2. Select a saved resource and assign it to a relevant **Course**.
  3. Navigate to that **Course** folder.
  4. Confirm the resource appears inside the selected course folder.
* **Goal:** Verify resource categorization and folder organization.

### Task 3: Customize the Feed and Notification Settings
* **Scenario:** A professor wants to filter their feed to a single class and configure daily notification alerts.
* **Steps:**
  1. Navigate to the **Home** screen.
  2. Filter the feed by a specific course.
  3. Open **Settings**.
  4. Enable notifications and customize the **Daily Brief** notification preferences.
  5. Confirm that the updated preferences are saved and reflected.
* **Goal:** Verify feed personalization and user settings persistence.
