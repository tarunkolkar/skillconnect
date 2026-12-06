import { api } from '../core/api.js';

const registrationPaths = {
  learn: {
    label: 'Your selected path - Learner',
    title: 'Start learning something new.',
    description: 'Learner tools are ready as soon as you create your account.'
  },
  teach: {
    label: 'Your selected path - Teacher',
    title: 'Share what you know.',
    description: 'Your teaching application is reviewed by a person before teacher tools are unlocked.'
  },
  both: {
    label: 'Your selected path - Learner and teacher',
    title: 'Learn and teach together.',
    description: 'Your learner tools are ready right away. Teaching tools unlock after verification.'
  }
};

const skillSuggestions = {
  'Programming & Technology': ['HTML', 'CSS', 'JavaScript', 'Python', 'Java', 'C', 'C++', 'React', 'Node.js'],
  'Web Development': ['Frontend Development', 'Backend Development', 'React', 'Node.js'],
  'Graphic Design': ['UI/UX Design', 'Graphic Design', 'Figma', 'Photoshop'],
  'Video & Animation': ['Video Editing', 'Animation'],
  'Languages & Communication': ['English Speaking', 'Public Speaking', 'Presentation Skills', 'Interview Preparation'],
  'Digital Marketing': ['Digital Marketing', 'SEO', 'Social Media Marketing'],
  'Business & Entrepreneurship': ['Business Management', 'Entrepreneurship', 'Accounting'],
  'Crafts & DIY': ['Tailoring', 'Welding', 'Electrical Work', 'Plumbing', 'Mobile Repair'],
  'Academic Tutoring': ['Mathematics', 'Science'],
  'Personal Development': ['Communication', 'Leadership']
};

const form = document.querySelector('#registerForm');
if (!form) throw new Error('Registration form was not found.');

const statusMessage = document.querySelector('#registerStatus');
const submitButton = document.querySelector('#registerSubmit');
const roleOptions = [...form.querySelectorAll('input[name="accountType"]')];
const learnerFields = document.querySelector('#learnerFields');
const teacherFields = document.querySelector('#teacherFields');
const selectedSkills = { learner: [], teacher: [] };
let categories = [];

const setStatus = (message, success = false) => {
  statusMessage.textContent = message;
  statusMessage.dataset.state = success ? 'success' : 'error';
};

const createSkillPicker = (picker) => {
  const type = picker.dataset.skillPicker;
  const categorySelect = picker.querySelector('.skill-category');
  const skillInput = picker.querySelector('.skill-name');
  const addButton = picker.querySelector('.skill-add');
  const tagList = picker.querySelector('.skill-tags');

  for (const category of categories) {
    const option = document.createElement('option');
    option.value = category.id;
    option.textContent = category.name;
    categorySelect.append(option);
  }

  const render = () => {
    tagList.replaceChildren();
    selectedSkills[type].forEach((skill, index) => {
      const tag = document.createElement('span');
      tag.className = 'skill-tag';
      tag.append(document.createTextNode(skill.name));

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.setAttribute('aria-label', `Remove ${skill.name}`);
      remove.textContent = '×';
      remove.addEventListener('click', () => {
        selectedSkills[type].splice(index, 1);
        render();
      });

      tag.append(remove);
      tagList.append(tag);
    });
  };

  addButton.addEventListener('click', () => {
    const name = skillInput.value.trim();
    if (!name) return;
    if (selectedSkills[type].some((skill) => skill.name.toLowerCase() === name.toLowerCase())) {
      setStatus(`${name} is already in your selected skills.`);
      return;
    }

    selectedSkills[type].push({ name, categoryId: Number(categorySelect.value) });
    skillInput.value = '';
    setStatus('');
    render();
  });

  skillInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      addButton.click();
    }
  });
};

const addEvidenceCard = () => {
  const template = document.querySelector('#evidenceTemplate');
  const card = template.content.firstElementChild.cloneNode(true);
  card.querySelector('.remove-evidence').addEventListener('click', () => card.remove());
  document.querySelector('#evidenceList').append(card);
};

const updateRoleSections = () => {
  const role = roleOptions.find((option) => option.checked)?.value;
  const showLearner = role === 'learn' || role === 'both';
  const showTeacher = role === 'teach' || role === 'both';

  learnerFields.hidden = !showLearner;
  learnerFields.disabled = !showLearner;
  teacherFields.hidden = !showTeacher;
  teacherFields.disabled = !showTeacher;
  submitButton.textContent = role === 'teach'
    ? 'Create account and submit teacher application'
    : role === 'both'
      ? 'Create learner account and submit teacher application'
      : 'Create my learner account';

  const context = registrationPaths[role];
  if (context) {
    document.querySelector('#signupContextLabel').textContent = context.label;
    document.querySelector('#signupContextTitle').textContent = 'What happens next';
    document.querySelector('#signupContextDescription').textContent = context.description;
    document.querySelector('#signupContext').hidden = false;
  } else {
    document.querySelector('#signupContext').hidden = true;
  }
};

const initialize = async () => {
  const params = new URLSearchParams(window.location.search);
  const requestedMode = params.get('mode');
  const initialMode = requestedMode === 'exchange' ? 'both' : requestedMode;
  if (registrationPaths[initialMode]) {
    roleOptions.find((option) => option.value === initialMode).checked = true;
  }
  roleOptions.forEach((option) => option.addEventListener('change', updateRoleSections));
  updateRoleSections();

  try {
    const response = await api.get('/platform/skills');
    categories = response.data.categories;
    if (!Array.isArray(categories) || categories.length === 0) throw new Error('No active skill categories are available.');
  } catch (error) {
    setStatus(error.message || 'Skill categories could not be loaded. Please try again later.');
    submitButton.disabled = true;
    return;
  }

  for (const picker of document.querySelectorAll('[data-skill-picker]')) createSkillPicker(picker);

  const suggestions = document.querySelector('#skillSuggestions');
  categories.forEach((category) => {
    (skillSuggestions[category.name] || []).forEach((name) => {
      const option = document.createElement('option');
      option.value = name;
      suggestions.append(option);
    });
  });

  document.querySelector('#addEvidence').addEventListener('click', addEvidenceCard);
  document.querySelector('#feeType').addEventListener('change', (event) => {
    const isPaid = event.target.value === 'paid';
    document.querySelector('#feeAmountGroup').hidden = !isPaid;
    document.querySelector('#feeAmount').required = isPaid;
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    setStatus('');
    if (!form.reportValidity()) return;

    const accountType = roleOptions.find((option) => option.checked)?.value;
    if (!accountType) {
      setStatus('Choose whether you want to learn, teach, or both.');
      return;
    }
    if ((accountType === 'learn' || accountType === 'both') && selectedSkills.learner.length === 0) {
      setStatus('Add at least one skill you want to learn.');
      return;
    }
    if ((accountType === 'teach' || accountType === 'both') && selectedSkills.teacher.length === 0) {
      setStatus('Add at least one skill you want to teach.');
      return;
    }
    if (document.querySelector('#password').value !== document.querySelector('#confirmPassword').value) {
      setStatus('The passwords do not match.');
      return;
    }

    const files = [];
    const documentsMetadata = [];
    for (const card of document.querySelectorAll('.evidence-card')) {
      const file = card.querySelector('.evidence-file').files[0];
      if (!file) continue;
      if (file.size > 8 * 1024 * 1024) {
        setStatus(`${file.name} is larger than the 8 MB upload limit.`);
        return;
      }
      const courseName = card.querySelector('.evidence-course').value.trim();
      if (!courseName) {
        setStatus('Enter a course or document name for each uploaded file.');
        return;
      }
      files.push(file);
      documentsMetadata.push({
        documentType: card.querySelector('.evidence-type').value,
        courseName,
        issuingInstitution: card.querySelector('.evidence-issuer').value.trim(),
        certificateId: card.querySelector('.evidence-id').value.trim(),
        completedOn: card.querySelector('.evidence-date').value,
        verificationUrl: card.querySelector('.evidence-url').value.trim()
      });
    }

    const alternativeEvidence = [
      ['portfolio', '#portfolioUrl'],
      ['github', '#githubUrl'],
      ['demonstration', '#demonstrationUrl']
    ].flatMap(([type, selector]) => {
      const value = document.querySelector(selector).value.trim();
      return value ? [{ type, url: value }] : [];
    });

    const payload = new FormData(form);
    payload.set('learningSkills', JSON.stringify(selectedSkills.learner));
    payload.set('teachingSkills', JSON.stringify(selectedSkills.teacher));
    payload.set('topics', JSON.stringify(document.querySelector('#topics').value.split(',').map((item) => item.trim()).filter(Boolean)));
    payload.set('languages', JSON.stringify(document.querySelector('#languages').value.split(',').map((item) => item.trim()).filter(Boolean)));
    payload.set('alternativeEvidence', JSON.stringify(alternativeEvidence));
    payload.set('documentsMetadata', JSON.stringify(documentsMetadata));
    payload.set('manualAssessment', String(document.querySelector('#manualAssessment').checked));
    files.forEach((file) => payload.append('documents', file, file.name));

    submitButton.disabled = true;
    const originalLabel = submitButton.textContent;
    submitButton.textContent = 'Creating your account...';
    try {
      const response = await api.upload('/auth/register', payload);
      setStatus(response.message, true);
      window.setTimeout(() => { window.location.href = '/dashboard.html'; }, 800);
    } catch (error) {
      setStatus(error.message || 'Your account could not be created. Please check the form and try again.');
      submitButton.disabled = false;
      submitButton.textContent = originalLabel;
    }
  });
};

initialize();
