import React, { useState, useEffect } from 'react'
import { Alert, Platform } from 'react-native'
import { getAllUsers, deleteUser, updateUserRole, User } from '../../../services/admin.service'
import { UserManagement } from './components/UserManagement'
import AdminUsersWeb from './AdminUsersWeb'

const AdminDashboard = () => {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [modalVisible, setModalVisible] = useState(false)
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [newRole, setNewRole] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    loadUsers()
  }, [])

  const loadUsers = async () => {
    try {
      const fetchedUsers = await getAllUsers()
      setUsers(fetchedUsers)
      setErrorMessage('')
    } catch (error) {
      console.error('Error loading users:', error)
      const message = error instanceof Error ? error.message : 'Vui lòng thử lại.'
      setErrorMessage(message)
      if (Platform.OS !== 'web') Alert.alert('Không thể tải người dùng', message)
    } finally {
      setLoading(false)
    }
  }

  const handleRefresh = async () => {
    setRefreshing(true)
    await loadUsers()
    setRefreshing(false)
  }

  const handleDeleteUser = async (email: string) => {
    try {
      await deleteUser(email)
      setUsers(currentUsers => currentUsers.filter(user => user.email !== email))
      setErrorMessage('')
    } catch (error) {
      console.error('Error deleting user:', error)
      const message = error instanceof Error ? error.message : 'Vui lòng thử lại.'
      setErrorMessage(message)
      if (Platform.OS !== 'web') Alert.alert('Không thể xóa tài khoản', message)
    }
  }

  const openEditModal = (user: User) => {
    setSelectedUser(user)
    setNewRole(user.role || 'customer')
    setModalVisible(true)
  }

  const handleUpdateRole = async () => {
    if (!selectedUser || !newRole) return

    try {
      await updateUserRole(selectedUser.email, newRole)
      setUsers(currentUsers => currentUsers.map(user => 
        user.email === selectedUser.email 
          ? { ...user, role: newRole }
          : user
      ))
      setModalVisible(false)
      setErrorMessage('')
    } catch (error) {
      console.error('Error updating user role:', error)
      const message = error instanceof Error ? error.message : 'Vui lòng thử lại.'
      setErrorMessage(message)
      if (Platform.OS !== 'web') Alert.alert('Không thể cập nhật vai trò', message)
    }
  }

  const managementProps = {
    users,
    loading,
    refreshing,
    modalVisible,
    selectedUser,
    newRole,
    onRefresh: handleRefresh,
    onDeleteUser: handleDeleteUser,
    onOpenEditModal: openEditModal,
    onUpdateRole: handleUpdateRole,
    setModalVisible,
    setNewRole,
  }

  return Platform.OS === 'web'
    ? <AdminUsersWeb {...managementProps} error={errorMessage} />
    : <UserManagement {...managementProps} />
}

export default AdminDashboard