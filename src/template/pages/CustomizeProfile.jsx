import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FiCamera, FiUser, FiMail, FiPhone, FiMapPin, FiSave, FiEye, FiEyeOff } from 'react-icons/fi'
import axios from 'axios'
import { getMyProfile, updateMyProfile } from '../api/profileApi'
import { compressFileForUpload } from '../utils/compressUploadFiles'

const CustomizeProfile = () => {
  const navigate = useNavigate()
  const [avatarUrl, setAvatarUrl] = useState('https://ui-avatars.com/api/?name=Vaishnavi Medicare+User&background=14b8a6&color=fff')
  const [selectedAvatarFile, setSelectedAvatarFile] = useState(null)
  const [isCompressingAvatar, setIsCompressingAvatar] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [status, setStatus] = useState({ type: '', message: '' })
  const [changePasswordStatus, setChangePasswordStatus] = useState({ type: '', message: '' })
  const [isChangingPassword, setIsChangingPassword] = useState(false)
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    address: '',
    instagram: '',
    twitter: '',
    linkedin: '',
  })
  const [passwordForm, setPasswordForm] = useState({
    oldPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [showPasswords, setShowPasswords] = useState({
    oldPassword: false,
    newPassword: false,
    confirmPassword: false,
  })

  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }))

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        if (!localStorage.getItem('access_token')) return

        const profile = await getMyProfile()
        setForm({
          fullName: profile.full_name || '',
          email: profile.email || '',
          phone: profile.mobile_number || profile.phone || '',
          address: profile.address || '',
          instagram: profile.instagram || '',
          twitter: profile.twitter || '',
          linkedin: profile.linkedin || '',
        })
        if (profile.profile_pic) setAvatarUrl(profile.profile_pic)
      } catch (error) {
        console.error('Error loading profile:', error)
      }
    }
    fetchProfile()
  }, [])

  const handleSave = async () => {
    if (!localStorage.getItem('access_token')) {
      setStatus({ type: 'error', message: 'Please log in to update your profile.' })
      return
    }

    try {
      setIsSaving(true)
      setStatus({ type: '', message: '' })

      const updated = await updateMyProfile({
        full_name: form.fullName,
        email: form.email,
        phone: form.phone,
        address: form.address,
        instagram: form.instagram,
        twitter: form.twitter,
        linkedin: form.linkedin,
        profilePicFile: selectedAvatarFile || undefined,
      })

      const currentAuthUser = JSON.parse(localStorage.getItem('authUser') || '{}')
      const updatedAuthUser = {
        ...currentAuthUser,
        ...(updated.raw || {}),
        first_name: updated.first_name || currentAuthUser.first_name,
        middle_name: updated.middle_name || currentAuthUser.middle_name,
        last_name: updated.last_name || currentAuthUser.last_name,
        email: updated.email || currentAuthUser.email,
        mobile_number: updated.mobile_number || currentAuthUser.mobile_number,
        address: updated.address || currentAuthUser.address,
        profile_pic: updated.profile_pic || currentAuthUser.profile_pic,
        avatar: updated.profile_pic || currentAuthUser.avatar,
        profile_picture: updated.profile_pic || currentAuthUser.profile_picture,
      }

      localStorage.setItem('authUser', JSON.stringify(updatedAuthUser))
      window.dispatchEvent(new Event('auth-changed'))
      setSelectedAvatarFile(null)
      if (updated.profile_pic) setAvatarUrl(updated.profile_pic)
      setForm((prev) => ({
        ...prev,
        fullName: updated.full_name || prev.fullName,
        email: updated.email || prev.email,
        phone: updated.mobile_number || updated.phone || prev.phone,
        address: updated.address || prev.address,
        instagram: updated.instagram || prev.instagram,
        twitter: updated.twitter || prev.twitter,
        linkedin: updated.linkedin || prev.linkedin,
      }))

      setStatus({ type: 'success', message: 'Profile updated successfully.' })
    } catch (error) {
      console.error('Error saving profile:', error)
      const message =
        error?.response?.data?.message ||
        error?.response?.data?.detail ||
        error?.message ||
        'Unable to save your profile. Please try again.'
      setStatus({ type: 'error', message })
    } finally {
      setIsSaving(false)
    }
  }

  const updatePasswordField = (key, value) =>
    setPasswordForm((prev) => ({ ...prev, [key]: value }))

  const handleChangePassword = async () => {
    const access = localStorage.getItem('access_token')
    if (!access) {
      setChangePasswordStatus({ type: 'error', message: 'Please log in to change your password.' })
      return
    }

    if (!passwordForm.oldPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
      setChangePasswordStatus({ type: 'error', message: 'Please fill all password fields.' })
      return
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setChangePasswordStatus({ type: 'error', message: 'New password and confirm password do not match.' })
      return
    }

    try {
      setIsChangingPassword(true)
      setChangePasswordStatus({ type: '', message: '' })

      await axios.post(
        `${import.meta.env.VITE_BASEURL_CARE}/api/change-password/`,
        {
          old_password: passwordForm.oldPassword,
          new_password: passwordForm.newPassword,
          new_password_confirm: passwordForm.confirmPassword,
        },
        { headers: { Authorization: `Bearer ${access}` } }
      )

      setPasswordForm({ oldPassword: '', newPassword: '', confirmPassword: '' })
      setChangePasswordStatus({ type: 'success', message: 'Password changed successfully. Logging out...' })

      // Force fresh login after password update.
      localStorage.removeItem('authUser')
      localStorage.removeItem('authTokens')
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
      localStorage.removeItem('user_type')
      window.dispatchEvent(new Event('auth-changed'))

      window.alert('Password changed successfully. Please login with your new credentials.')
      navigate('/login', { replace: true })
    } catch (error) {
      console.error('Error changing password:', error)
      const apiData = error.response?.data
      const message =
        apiData?.message ||
        apiData?.detail ||
        (Array.isArray(apiData?.new_password) ? apiData.new_password[0] : '') ||
        'Unable to change password. Please try again.'
      setChangePasswordStatus({ type: 'error', message })
    } finally {
      setIsChangingPassword(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Customize Profile</h1>
          <p className="text-slate-500 mt-1">Update your personal information and profile picture</p>
        </div>

        <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6">
          <div className="flex flex-col sm:flex-row gap-6">
            <div className="sm:w-1/3">
              <div className="relative w-36 h-36 rounded-full overflow-hidden mx-auto sm:mx-0 shadow-inner border border-slate-100">
                <img src={avatarUrl} alt="avatar" className="w-full h-full object-cover" />
                <label
                  className={`absolute bottom-2 right-2 rounded-full p-2 shadow-lg ${
                    isCompressingAvatar
                      ? 'cursor-wait bg-teal-500 text-white opacity-80'
                      : 'cursor-pointer bg-teal-600 text-white'
                  }`}
                  title={isCompressingAvatar ? 'Compressing photo...' : 'Change photo'}
                >
                  <FiCamera />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={isCompressingAvatar || isSaving}
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      e.target.value = ''
                      if (!file) return

                      setIsCompressingAvatar(true)
                      setStatus({ type: '', message: '' })
                      try {
                        const result = await compressFileForUpload(file, {
                          maxDimension: 1024,
                        })
                        const nextFile = result?.file || file
                        setSelectedAvatarFile(nextFile)
                        setAvatarUrl((prev) => {
                          if (typeof prev === 'string' && prev.startsWith('blob:')) {
                            URL.revokeObjectURL(prev)
                          }
                          return URL.createObjectURL(nextFile)
                        })
                      } catch (error) {
                        console.error('Error compressing profile photo:', error)
                        setSelectedAvatarFile(file)
                        setAvatarUrl((prev) => {
                          if (typeof prev === 'string' && prev.startsWith('blob:')) {
                            URL.revokeObjectURL(prev)
                          }
                          return URL.createObjectURL(file)
                        })
                        setStatus({
                          type: 'error',
                          message: 'Photo compression failed; original image will be used.',
                        })
                      } finally {
                        setIsCompressingAvatar(false)
                      }
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Full Name</label>
                <div className="flex items-center gap-2 border border-slate-200 rounded-xl px-3 bg-white">
                  <FiUser className="text-slate-400" />
                  <input
                    value={form.fullName}
                    onChange={(e) => update('fullName', e.target.value)}
                    placeholder="Your name"
                    className="w-full p-2 outline-none text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Email</label>
                <div className="flex items-center gap-2 border border-slate-200 rounded-xl px-3 bg-white">
                  <FiMail className="text-slate-400" />
                  <input
                    value={form.email}
                    onChange={(e) => update('email', e.target.value)}
                    placeholder="Email address"
                    className="w-full p-2 outline-none text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Phone</label>
                <div className="flex items-center gap-2 border border-slate-200 rounded-xl px-3 bg-white">
                  <FiPhone className="text-slate-400" />
                  <input
                    value={form.phone}
                    onChange={(e) => update('phone', e.target.value)}
                    placeholder="Phone number"
                    className="w-full p-2 outline-none text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Address</label>
                <div className="flex items-center gap-2 border border-slate-200 rounded-xl px-3 bg-white">
                  <FiMapPin className="text-slate-400" />
                  <input
                    value={form.address}
                    onChange={(e) => update('address', e.target.value)}
                    placeholder="Address"
                    className="w-full p-2 outline-none text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Instagram</label>
                <input
                  value={form.instagram}
                  onChange={(e) => update('instagram', e.target.value)}
                  placeholder="@yourhandle"
                  className="w-full p-2 border border-slate-200 rounded-xl outline-none text-slate-900"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Twitter</label>
                <input
                  value={form.twitter}
                  onChange={(e) => update('twitter', e.target.value)}
                  placeholder="@yourhandle"
                  className="w-full p-2 border border-slate-200 rounded-xl outline-none text-slate-900"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-600 mb-1">LinkedIn</label>
                <input
                  value={form.linkedin}
                  onChange={(e) => update('linkedin', e.target.value)}
                  placeholder="Profile URL"
                  className="w-full p-2 border border-slate-200 rounded-xl outline-none text-slate-900"
                />
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            {status.message && (
              <div
                className={`flex-1 rounded-2xl px-4 py-3 text-sm ${
                  status.type === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'
                }`}
              >
                {status.message}
              </div>
            )}
            <button
              onClick={handleSave}
              disabled={isSaving || isCompressingAvatar}
              className="px-5 py-3 rounded-full bg-teal-600 text-white font-semibold hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-2 justify-center"
            >
              <FiSave className="w-4 h-4" />
              {isSaving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200">
            <h2 className="text-lg font-semibold text-slate-900">Change Password</h2>
            <p className="text-sm text-slate-500 mt-1">Use your current password and set a new one.</p>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Old Password</label>
                <div className="flex items-center gap-2 border border-slate-200 rounded-xl px-3 bg-white">
                  <input
                    type={showPasswords.oldPassword ? 'text' : 'password'}
                    value={passwordForm.oldPassword}
                    onChange={(e) => updatePasswordField('oldPassword', e.target.value)}
                    placeholder="Enter old password"
                    className="w-full p-2 outline-none text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setShowPasswords((prev) => ({ ...prev, oldPassword: !prev.oldPassword }))
                    }
                    className="text-slate-500 hover:text-slate-700"
                    aria-label={showPasswords.oldPassword ? 'Hide old password' : 'Show old password'}
                  >
                    {showPasswords.oldPassword ? <FiEyeOff /> : <FiEye />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">New Password</label>
                <div className="flex items-center gap-2 border border-slate-200 rounded-xl px-3 bg-white">
                  <input
                    type={showPasswords.newPassword ? 'text' : 'password'}
                    value={passwordForm.newPassword}
                    onChange={(e) => updatePasswordField('newPassword', e.target.value)}
                    placeholder="Enter new password"
                    className="w-full p-2 outline-none text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setShowPasswords((prev) => ({ ...prev, newPassword: !prev.newPassword }))
                    }
                    className="text-slate-500 hover:text-slate-700"
                    aria-label={showPasswords.newPassword ? 'Hide new password' : 'Show new password'}
                  >
                    {showPasswords.newPassword ? <FiEyeOff /> : <FiEye />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Confirm Password</label>
                <div className="flex items-center gap-2 border border-slate-200 rounded-xl px-3 bg-white">
                  <input
                    type={showPasswords.confirmPassword ? 'text' : 'password'}
                    value={passwordForm.confirmPassword}
                    onChange={(e) => updatePasswordField('confirmPassword', e.target.value)}
                    placeholder="Confirm new password"
                    className="w-full p-2 outline-none text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setShowPasswords((prev) => ({
                        ...prev,
                        confirmPassword: !prev.confirmPassword,
                      }))
                    }
                    className="text-slate-500 hover:text-slate-700"
                    aria-label={showPasswords.confirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  >
                    {showPasswords.confirmPassword ? <FiEyeOff /> : <FiEye />}
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              {changePasswordStatus.message && (
                <div
                  className={`flex-1 rounded-2xl px-4 py-3 text-sm ${
                    changePasswordStatus.type === 'success'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-600'
                  }`}
                >
                  {changePasswordStatus.message}
                </div>
              )}
              <button
                onClick={handleChangePassword}
                disabled={isChangingPassword}
                className="px-5 py-3 rounded-full bg-teal-600 text-white font-semibold hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-2 justify-center"
              >
                {isChangingPassword ? 'Changing...' : 'Change Password'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default CustomizeProfile

