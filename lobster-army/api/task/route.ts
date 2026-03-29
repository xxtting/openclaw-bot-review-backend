import { NextRequest, NextResponse } from 'next/server';

// 飞书Bitable配置
const BITABLE_CONFIG = {
  appToken: process.env.LOBSTER_ARMY_BITABLE_APP_TOKEN || 'W0Khbl3ScaL6lQsle06ckfCknj6',
  tableId: process.env.LOBSTER_ARMY_BITABLE_TABLE_ID || 'tblehLPjqEv0T3om',
};

// 任务类型定义
export interface Task {
  taskId?: string;
  title: string;
  description?: string;
  status: 'pending' | 'in_progress' | 'review' | 'done';
  assignee?: string;
  reviewer?: string;
  progress?: number;
  legionId: string;
  createdAt?: number;
  updatedAt?: number;
}

/**
 * 获取任务列表
 * GET /api/task?legionId=xxx&status=xxx
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const legionId = searchParams.get('legionId');
    const status = searchParams.get('status');
    const assignee = searchParams.get('assignee');

    if (!legionId) {
      return NextResponse.json(
        { error: 'Missing required parameter: legionId' },
        { status: 400 }
      );
    }

    // TODO: 实现从飞书Bitable获取任务列表
    // 这里返回模拟数据
    const mockTasks: Task[] = [
      {
        taskId: 'task_001',
        title: '设计龙虾军团Logo',
        description: '设计一个具有创意的军团Logo',
        status: 'in_progress',
        assignee: 'user_001',
        reviewer: 'user_002',
        progress: 60,
        legionId,
        createdAt: Date.now() - 86400000,
        updatedAt: Date.now(),
      },
      {
        taskId: 'task_002',
        title: '开发任务管理系统',
        description: '实现任务的增删改查功能',
        status: 'pending',
        assignee: 'user_002',
        reviewer: 'user_001',
        progress: 0,
        legionId,
        createdAt: Date.now() - 172800000,
        updatedAt: Date.now() - 86400000,
      },
    ];

    // 过滤条件
    let filteredTasks = mockTasks;
    if (status) {
      filteredTasks = filteredTasks.filter(task => task.status === status);
    }
    if (assignee) {
      filteredTasks = filteredTasks.filter(task => task.assignee === assignee);
    }

    return NextResponse.json({
      success: true,
      data: filteredTasks,
      total: filteredTasks.length,
    });
  } catch (error) {
    console.error('Error fetching tasks:', error);
    return NextResponse.json(
      { error: 'Failed to fetch tasks' },
      { status: 500 }
    );
  }
}

/**
 * 创建新任务
 * POST /api/task
 */
export async function POST(request: NextRequest) {
  try {
    const body: Task = await request.json();

    // 验证必填字段
    if (!body.title || !body.status || !body.legionId) {
      return NextResponse.json(
        { error: 'Missing required fields: title, status, legionId' },
        { status: 400 }
      );
    }

    // 验证状态值
    const validStatuses = ['pending', 'in_progress', 'review', 'done'];
    if (!validStatuses.includes(body.status)) {
      return NextResponse.json(
        { error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` },
        { status: 400 }
      );
    }

    // 验证进度范围
    if (body.progress !== undefined && (body.progress < 0 || body.progress > 100)) {
      return NextResponse.json(
        { error: 'Progress must be between 0 and 100' },
        { status: 400 }
      );
    }

    // 生成任务ID和时间戳
    const taskId = `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const now = Date.now();

    const newTask: Task = {
      taskId,
      ...body,
      progress: body.progress ?? 0,
      createdAt: now,
      updatedAt: now,
    };

    // TODO: 实现写入飞书Bitable
    // await feishu_bitable_create_record({...})

    return NextResponse.json({
      success: true,
      data: newTask,
      message: 'Task created successfully',
    }, { status: 201 });
  } catch (error) {
    console.error('Error creating task:', error);
    return NextResponse.json(
      { error: 'Failed to create task' },
      { status: 500 }
    );
  }
}

/**
 * 更新任务
 * PATCH /api/task?taskId=xxx
 */
export async function PATCH(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const taskId = searchParams.get('taskId');

    if (!taskId) {
      return NextResponse.json(
        { error: 'Missing required parameter: taskId' },
        { status: 400 }
      );
    }

    const body = await request.json();

    // 验证状态值（如果提供）
    if (body.status) {
      const validStatuses = ['pending', 'in_progress', 'review', 'done'];
      if (!validStatuses.includes(body.status)) {
        return NextResponse.json(
          { error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` },
          { status: 400 }
        );
      }
    }

    // 验证进度范围（如果提供）
    if (body.progress !== undefined && (body.progress < 0 || body.progress > 100)) {
      return NextResponse.json(
        { error: 'Progress must be between 0 and 100' },
        { status: 400 }
      );
    }

    // 更新时间戳
    const updatedTask = {
      ...body,
      taskId,
      updatedAt: Date.now(),
    };

    // TODO: 实现更新飞书Bitable记录
    // await feishu_bitable_update_record({...})

    return NextResponse.json({
      success: true,
      data: updatedTask,
      message: 'Task updated successfully',
    });
  } catch (error) {
    console.error('Error updating task:', error);
    return NextResponse.json(
      { error: 'Failed to update task' },
      { status: 500 }
    );
  }
}

/**
 * 删除任务
 * DELETE /api/task?taskId=xxx
 */
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const taskId = searchParams.get('taskId');

    if (!taskId) {
      return NextResponse.json(
        { error: 'Missing required parameter: taskId' },
        { status: 400 }
      );
    }

    // TODO: 实现从飞书Bitable删除记录
    // await feishu_bitable_delete_record({...})

    return NextResponse.json({
      success: true,
      message: 'Task deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting task:', error);
    return NextResponse.json(
      { error: 'Failed to delete task' },
      { status: 500 }
    );
  }
}
